import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test, expect, type Page } from "@playwright/test";
import { authErrorMessage } from "../../lib/auth/feedback";
import {
  EMAIL_CHANGE_INTERMEDIATE_MESSAGE,
  emailChangeErrorMessage,
  isVerifiedEmailChangeCompletion,
  isVerifiedEmailChangeIntermediate,
} from "../../lib/auth/email-change-flow";

const evidence = process.env.MORROW_AUTH_ARTIFACT_DIR ?? path.join(os.tmpdir(), "morrow-auth-feedback-review");
test.beforeAll(async () => { await fs.mkdir(evidence, { recursive: true }); });
test.setTimeout(180_000);
test.use({ navigationTimeout: 120_000, trace: "off" });

test("secure email-change protocol distinguishes either first confirmation from verified completion", async () => {
  const pendingUser = { id: "user-1", email: "old@example.test", new_email: "new@example.test" };
  for (const firstInbox of ["current", "new"] as const) {
    expect(isVerifiedEmailChangeIntermediate({
      flow: "email-change",
      message: EMAIL_CHANGE_INTERMEDIATE_MESSAGE,
      user: pendingUser,
    }), `first confirmation in ${firstInbox} inbox`).toBe(true);
  }

  expect(isVerifiedEmailChangeCompletion({
    flow: "email-change",
    type: "email_change",
    credentialExchanged: true,
    beforeUser: pendingUser,
    user: { id: "user-1", email: "new@example.test", new_email: null },
  })).toBe(true);
  expect(isVerifiedEmailChangeCompletion({
    flow: "email-change",
    type: "email_change",
    credentialExchanged: true,
    beforeUser: { id: "other-user", email: "other@example.test" },
    user: { id: "user-1", email: "new@example.test" },
  })).toBe(false);
  expect(isVerifiedEmailChangeCompletion({
    flow: "email-change",
    type: "email_change",
    credentialExchanged: true,
    beforeUser: pendingUser,
    user: pendingUser,
  })).toBe(false);
  expect(isVerifiedEmailChangeIntermediate({
    flow: "email-change",
    message: EMAIL_CHANGE_INTERMEDIATE_MESSAGE,
    user: { id: "user-1", email: "old@example.test" },
  })).toBe(false);
  expect(emailChangeErrorMessage("otp_expired")).toBe(
    "That confirmation link can’t be used. Request a new email change from Account settings.",
  );
  expect(emailChangeErrorMessage(null)).toBe(
    "We couldn’t complete this email change. Check Account settings and try again.",
  );
});

async function readyForm(page: Page) {
  const form = await page.getByRole("dialog").count() ? page.getByRole("dialog").locator("form") : page.locator("form").first();
  await expect.poll(() => form.evaluate(element =>
    Object.entries(element).some(([key, value]) => key.startsWith("__reactProps") && typeof value.onSubmit === "function")
  ), { timeout: 60_000 }).toBe(true);
}

test("recovery marker survives the first cross-site email redirect", async ({ browser }) => {
  const server = createServer((request, response) => {
    const port = (server.address() as AddressInfo).port;
    const lax = request.url?.includes("lax");
    if (request.url?.startsWith("/start")) response.end(`<a href="/verify${lax ? '?lax' : ''}">Reset password</a>`);
    else if (request.url?.startsWith("/verify")) {
      response.writeHead(302, { Location: `http://localhost:${port}/callback${lax ? '?lax' : ''}` }); response.end();
    } else if (request.url?.startsWith("/callback")) {
      response.writeHead(302, { "Set-Cookie": `recovery=fixture; Path=/; HttpOnly; SameSite=${lax ? 'Lax' : 'Strict'}`, Location: "/reset" }); response.end();
    } else response.end(JSON.stringify({ authorized: request.headers.cookie?.includes("recovery=fixture") ?? false }));
  });
  await new Promise<void>(resolve => server.listen(0, resolve));
  try {
    for (const policy of ["strict", "lax"]) {
      const context = await browser.newContext();
      try {
        const page = await context.newPage();
        await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/start?${policy}`);
        await page.getByRole("link", { name: "Reset password" }).click();
        await page.waitForURL("**/reset");
        expect(JSON.parse(await page.locator("body").innerText()).authorized).toBe(policy === "lax");
      } finally { await context.close(); }
    }
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});

for (const width of [1440, 390]) {
  test(`recovery authorization validation pending and active selection at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const browserErrors: string[] = [];
    page.on("pageerror", error => browserErrors.push(error.message));
    page.on("console", message => { if (message.type() === "error" && /Date\.now|hydrated|prerender/i.test(message.text())) browserErrors.push(message.text()); });
    let requests = 0;
    let status = 400;
    let release: (() => void) | undefined;
    await page.route("**/auth/v1/**", route => route.abort());
    await page.route("**/auth/recovery/complete", async route => {
      requests++;
      if (release) await new Promise<void>(resolve => { release = resolve; });
      await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(status === 200 ? { ok: true } : { ok: false, code: "weak_password" }) });
    });
    await page.goto("/auth-preview?form=reset-password", { waitUntil: "domcontentloaded" });
    await readyForm(page);
    const password = page.getByLabel("New password", { exact: true });
    const confirmation = page.getByLabel("Confirm new password", { exact: true });
    const submit = page.getByRole("button", { name: "Reset password", exact: true });
    await expect(submit).toBeEnabled();
    await password.fill("x".repeat(5));
    await confirmation.fill("other");
    await submit.click();
    await expect(page.getByText("Use at least 6 characters.", { exact: true })).toBeVisible();
    await expect(page.getByText("Passwords do not match.", { exact: true })).toBeVisible();
    expect(requests).toBe(0);
    // Correct and submit without blurring the confirmation; no isValid gate.
    // Native input events as emitted by autofill are supported; this fixture is
    // not evidence of a real saved password-manager filling the browser.
    const nextValue = "x".repeat(6);
    for (const input of [password, confirmation]) await input.evaluate((element, value) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(element, value);
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
    }, nextValue);
    await confirmation.press("Enter");
    await expect.poll(() => requests).toBe(1);
    await expect(page.locator('[data-variant="inline"][role="alert"]')).toContainText("rejected this password");
    await expect(password).toHaveValue(nextValue);
    await expect(confirmation).toHaveValue(nextValue);
    status = 200;
    release = () => {};
    await confirmation.press("Enter");
    await expect(page.getByRole("button", { name: "Updating…" })).toBeDisabled();
    await expect.poll(() => requests).toBe(2);
    release!(); release = undefined;
    await expect(page.getByRole("heading", { name: "Password updated", exact: true })).toBeVisible();
    await page.screenshot({ path: path.join(evidence, `reset-success-${width}.png`), animations: "disabled" });

    await page.goto("/reset-password?flow=recovery", { waitUntil: "domcontentloaded" });
    await readyForm(page);
    await expect(submit).toBeDisabled();
    await expect(page.locator('[data-variant="inline"][role="alert"]')).toContainText("couldn’t authorize");
    await expect(page.getByText("This page only accepts", { exact: false })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/forgot-password");
    await page.screenshot({ path: path.join(evidence, `reset-unauthorized-${width}.png`), animations: "disabled" });

    // Isolated native controls exercise the global base rule, including textarea selection.
    await page.evaluate(() => {
      const holder = document.createElement("div");
      holder.innerHTML = '<p id="selection-copy">Selection review text</p><input id="selection-input" aria-label="Selection input" value="Selection review text"><textarea id="selection-textarea" aria-label="Selection textarea">Selection review text</textarea>';
      document.body.append(holder);
    });
    for (const selector of ["#selection-copy", "#selection-input", "#selection-textarea"]) {
      const result = await page.locator(selector).evaluate(element => {
        if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) { element.focus(); element.select(); }
        else { const range = document.createRange(); range.selectNodeContents(element); const selection = getSelection()!; selection.removeAllRanges(); selection.addRange(range); }
        const style = getComputedStyle(element, "::selection");
        return { background: style.backgroundColor, color: style.color, focused: document.hasFocus() };
      });
      expect(result).toEqual({ background: "rgb(227, 245, 155)", color: "rgb(18, 19, 22)", focused: true });
    }
    await page.emulateMedia({ forcedColors: "active" });
    const colors = await page.locator("#selection-copy").evaluate(element => ({ selection: getComputedStyle(element, "::selection").backgroundColor, adjusted: getComputedStyle(element).forcedColorAdjust }));
    expect(colors.selection).not.toBe("rgb(227, 245, 155)");
    expect(colors.adjusted).toBe("auto");
    expect(browserErrors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("recovery request uses the configured local callback without sending email", async ({ page, baseURL }) => {
  let destination: URL | undefined;
  await page.route("**/auth/v1/**", async route => {
    const request = new URL(route.request().url());
    if (request.pathname.endsWith("/recover")) {
      destination = new URL(request.searchParams.get("redirect_to")!);
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    }
    return route.abort();
  });
  await page.goto("/forgot-password", { waitUntil: "domcontentloaded" });
  await readyForm(page);
  await page.getByLabel("Email", { exact: true }).fill("fixture@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect.poll(() => destination?.origin).toBe(new URL(baseURL!).origin);
  expect(destination!.pathname).toBe("/auth/callback");
  expect(destination!.searchParams.get("next")).toBe("/reset-password");
  expect(destination!.searchParams.get("flow")).toBe("recovery");
  await expect(page.getByText("If an account uses this email, check your inbox for a reset link.")).toBeVisible();
});

test("unconfirmed sign-in exposes a guarded resend action with success and throttle feedback", async ({ page, baseURL }) => {
  let resendCalls = 0;
  let resendBody: Record<string, unknown> | undefined;
  let resendRedirectTo: string | null = null;
  let releaseFirst: (() => void) | undefined;
  await page.route("**/auth/v1/**", async route => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.pathname.endsWith("/token")) {
      return route.fulfill({
        status: 400,
        contentType: "application/json",
        headers: { "X-Supabase-Api-Version": "2024-01-01" },
        body: JSON.stringify({ code: "email_not_confirmed", error_code: "email_not_confirmed", msg: "Email not confirmed" }),
      });
    }
    if (requestUrl.pathname.endsWith("/resend")) {
      resendCalls++;
      resendBody = JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>;
      resendRedirectTo = requestUrl.searchParams.get("redirect_to");
      if (resendCalls === 1) {
        await new Promise<void>(resolve => { releaseFirst = resolve; });
        return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
      }
      return route.fulfill({
        status: 429,
        contentType: "application/json",
        headers: { "X-Supabase-Api-Version": "2024-01-01" },
        body: JSON.stringify({ code: "over_email_send_rate_limit", error_code: "over_email_send_rate_limit", msg: "private provider diagnostic" }),
      });
    }
    return route.abort();
  });

  await page.goto("/sign-in", { waitUntil: "domcontentloaded" });
  await readyForm(page);
  const email = page.getByLabel("Email", { exact: true });
  await email.fill("unconfirmed@example.test");
  await page.getByLabel("Password", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const authRegion = page.getByRole("region", { name: "Sign in to Morrow." });
  const feedback = authRegion.getByRole("alert");
  await expect(feedback).toContainText("Confirm your email before signing in");
  await expect(feedback).toContainText("request another confirmation email");
  const resend = page.getByRole("button", { name: "Resend confirmation email" });
  await expect(resend).toBeVisible();
  await expect(email).toHaveValue("unconfirmed@example.test");

  await resend.evaluate(button => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  const sending = page.getByRole("button", { name: "Sending confirmation email…" });
  await expect(sending).toBeDisabled();
  await expect(authRegion.getByRole("button", { name: "Sign in", exact: true })).toBeDisabled();
  await expect.poll(() => resendCalls).toBe(1);
  expect(resendBody).toMatchObject({ type: "signup", email: "unconfirmed@example.test" });
  const callback = new URL(resendRedirectTo!);
  expect(callback.origin).toBe(new URL(baseURL!).origin);
  expect(callback.pathname).toBe("/auth/callback");

  releaseFirst?.();
  await expect(page.getByText("Check your inbox for a confirmation email. Follow the link to finish creating your account.")).toBeVisible();
  await expect(resend).toBeEnabled();
  await resend.click();
  await expect(feedback).toHaveText("We can’t send another confirmation email yet. Please try again later.");
  await expect(resend).toBeEnabled();
  await expect(email).toHaveValue("unconfirmed@example.test");
  expect(resendCalls).toBe(2);
  expect(await page.locator('[data-variant="inline"][role="alert"]').textContent()).not.toContain("private provider diagnostic");
  await email.fill("different@example.test");
  await expect(resend).toBeHidden();
  await expect(feedback).toHaveCount(0);
});

test("structured auth errors distinguish throttling, network and unknown failures", () => {
  for (const task of ["reset", "account"] as const) expect(authErrorMessage({ code: "same_password", status: 422 }, task)).toBe("Choose a password different from your current one.");
  expect(authErrorMessage({ code: "weak_password" }, "reset")).toContain("security requirements");
  expect(authErrorMessage({ code: "email_not_confirmed" }, "sign-in")).toContain("Confirm your email");
  expect(authErrorMessage({ code: "invalid_credentials" }, "sign-in")).toContain("Email or password is incorrect");
  expect(authErrorMessage({ code: "user_not_found" }, "sign-in")).toBe(authErrorMessage({ code: "invalid_credentials" }, "sign-in"));
  expect(authErrorMessage({ code: "user_already_exists" }, "sign-up")).not.toContain("already exists");
  for (const code of ["session_not_found", "session_expired", "refresh_token_not_found", "bad_jwt"]) expect(authErrorMessage({ code }, "reset")).not.toContain("expired");
  expect(authErrorMessage({ code: "otp_expired" }, "reset")).toContain("expired");
  expect(authErrorMessage({ code: "reauthentication_needed" }, "account")).toContain("sign in again");
  expect(authErrorMessage({ code: "signup_disabled" }, "sign-up")).toContain("Account creation is currently unavailable");
  expect(authErrorMessage({ code: "email_provider_disabled" }, "sign-in")).toContain("Email sign-in is currently unavailable");
  expect(authErrorMessage({ code: "email_address_invalid" }, "sign-up")).toContain("different email address");
  expect(authErrorMessage({ code: "email_address_not_authorized" }, "forgot")).not.toContain("SMTP");
  expect(authErrorMessage({ code: "email_exists" }, "account")).toContain("Try another address");
  expect(authErrorMessage({ code: "validation_failed" }, "sign-up")).toContain("Check your details");
  expect(authErrorMessage({ code: "request_timeout" }, "reset")).toContain("took too long");
  expect(authErrorMessage({ code: "over_email_send_rate_limit", status: 429 }, "forgot")).toBe("We can’t send another reset email yet. Please try again later.");
  expect(authErrorMessage({ code: "over_email_send_rate_limit" }, "resend")).toContain("confirmation email");
  for (const error of [{ code: "over_request_rate_limit" }, { code: "over_sms_send_rate_limit" }, { status: 429 }]) {
    expect(authErrorMessage(error, "forgot")).toBe("Too many requests. Please try again later.");
  }
  expect(authErrorMessage({ name: "AuthRetryableFetchError", status: 0 }, "forgot")).toContain("Check your connection");
  expect(authErrorMessage(new TypeError("Failed to fetch"), "account")).toContain("Check your connection");
  expect(authErrorMessage({ name: "AuthRetryableFetchError", status: 503 }, "forgot")).not.toContain("connection");
  expect(authErrorMessage({ code: "unexpected_failure", status: 503 }, "reset")).toContain("temporarily unavailable");
  expect(authErrorMessage({ code: "unexpected_failure", message: "private diagnostic" }, "forgot")).toBe("We couldn’t request a reset email. Please try again.");
});

for (const width of [1440, 390]) {
  for (const mode of ["reset", "account"] as const) {
    test(`same_password is one associated field error with retained values and retry: ${mode} ${width}`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 900 });
      let requests = 0;
      let reject = true;
      const user = { id: "00000000-0000-0000-0000-000000000001", email: "fixture@example.com", app_metadata: {}, user_metadata: {}, aud: "authenticated", created_at: "2026-01-01T00:00:00Z" };
      const response = async (route: import("@playwright/test").Route) => {
        requests++;
        await route.fulfill({ status: reject ? (mode === "reset" ? 400 : 422) : 200, contentType: "application/json", headers: { "X-Supabase-Api-Version": "2024-01-01", "Access-Control-Expose-Headers": "X-Supabase-Api-Version" }, body: JSON.stringify(reject ? { ok: false, code: "same_password" } : mode === "reset" ? { ok: true } : user) });
      };
      await page.route("**/auth/v1/**", route => {
        if (mode === "account" && new URL(route.request().url()).pathname.endsWith("/user")) {
          return route.request().method() === "PUT" ? response(route) : route.fulfill({ json: user });
        }
        return route.abort();
      });
      await page.route("**/auth/recovery/complete", response);
      await page.goto(mode === "reset" ? "/auth-preview?form=reset-password" : "/auth-preview", { waitUntil: "domcontentloaded" });
      if (mode === "account") {
        await seedMockSession(page);
        const launcher = page.getByRole("button", { name: "Set or change password" });
        await expect.poll(() => launcher.evaluate(element => Object.entries(element).some(([key, value]) => key.startsWith("__reactProps") && typeof value.onClick === "function")), { timeout: 60_000 }).toBe(true);
        await launcher.click();
      }
      await readyForm(page);
      const password = page.getByLabel("New password", { exact: true });
      const confirmation = page.getByLabel(mode === "reset" ? "Confirm new password" : "Confirm password", { exact: true });
      await password.fill("fixture-password-one");
      await confirmation.fill("fixture-password-one");
      await confirmation.press("Enter");
      const message = "Choose a password different from your current one.";
      await expect(page.getByText(message, { exact: true })).toHaveCount(1);
      const errorId = mode === "reset" ? "auth-password-error" : "account-password-error";
      await expect(page.locator(`#${errorId}`)).toHaveText(message);
      await expect(password).toHaveAttribute("aria-invalid", "true");
      expect((await password.getAttribute("aria-describedby"))?.split(" ")).toContain(errorId);
      await expect(password).toBeFocused();
      await expect(password).toHaveValue("fixture-password-one");
      await expect(confirmation).toHaveValue("fixture-password-one");
      await expect(page.locator('[data-variant="inline"][role="alert"]')).toHaveCount(0);
      expect(requests).toBe(1);
      await page.screenshot({ path: path.join(evidence, `same-password-${mode}-${width}.png`), animations: "disabled" });
      reject = false;
      await password.fill("fixture-password-two");
      await expect(page.getByText(message, { exact: true })).toHaveCount(0);
      await confirmation.fill("fixture-password-two");
      await confirmation.press("Enter");
      await expect(page.getByText("Password updated", { exact: true })).toBeVisible();
      if (mode === "reset") {
        const heading = page.getByRole("heading", { name: "Password updated", exact: true });
        await expect(heading).toBeFocused();
        await expect(page.getByRole("main").locator("form, input, [role='alert'], [role='status']")).toHaveCount(0);
        await expect(page.getByText("Password requirements", { exact: true })).toHaveCount(0);
        await expect(page.getByRole("link", { name: "Request a new link" })).toHaveCount(0);
        const proceed = page.getByRole("button", { name: "Continue to Morrow", exact: true });
        await expect(proceed).toHaveAttribute("data-slot", "button");
        expect(await proceed.evaluate(element => getComputedStyle(element).backgroundColor)).toBe(await proceed.evaluate(element => {
          const sample = document.createElement("span"); sample.style.backgroundColor = "var(--primary)"; element.append(sample);
          const color = getComputedStyle(sample).backgroundColor; sample.remove(); return color;
        }));
        expect(await page.locator("#auth-title").count()).toBe(1);
        expect(await page.getByRole("main").getByRole("button").count()).toBe(1);
        await page.keyboard.press("Tab");
        await expect(proceed).toBeFocused();
        await page.screenshot({ path: path.join(evidence, `reset-completed-${width}.png`), animations: "disabled" });
        const destination = new URL("/", page.url()).href;
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(destination, { timeout: 60_000 });
      }
      expect(requests).toBe(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      // Only isolated fixture cookies/session were used; no real account or email.
      await context.clearCookies();
    });
  }
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`recovery feedback preserves retry and values at ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    let failure: { code?: string; status: number } | "network" = { code: "over_email_send_rate_limit", status: 429 };
    let requests = 0;
    let release: (() => void) | undefined;
    await page.route("**/auth/v1/recover*", async route => {
      requests++;
      if (release) await new Promise<void>(resolve => { release = resolve; });
      if (failure === "network") return route.abort("internetdisconnected");
      return route.fulfill({ status: failure.status, contentType: "application/json", headers: { "X-Supabase-Api-Version": "2024-01-01" }, body: JSON.stringify({ code: failure.code, error_code: failure.code, msg: "diagnostic must stay private" }) });
    });
    await page.goto("/forgot-password", { waitUntil: "domcontentloaded" });
    await readyForm(page);
    const email = page.getByLabel("Email", { exact: true });
    await email.fill("fixture@example.com");
    const submit = page.getByRole("button", { name: "Send reset link" });
    const cases = [
      [{ code: "over_email_send_rate_limit", status: 429 }, "We can’t send another reset email yet. Please try again later."],
      [{ code: "over_request_rate_limit", status: 429 }, "Too many requests. Please try again later."],
      [{ status: 429 }, "Too many requests. Please try again later."],
      ["network", "We couldn’t connect. Check your connection and try again."],
      [{ code: "unexpected_failure", status: 400 }, "We couldn’t request a reset email. Please try again."],
    ] as const;
    for (const [response, message] of cases) {
      failure = response;
      const previous = requests;
      await email.press("Enter");
      await expect(page.locator('[data-variant="inline"][role="alert"]')).toHaveText(message);
      await expect(page.locator('[data-variant="inline"][role="alert"] strong')).toHaveCount(0);
      await expect(email).toHaveValue("fixture@example.com");
      await expect(submit).toBeEnabled();
      expect(requests).toBe(previous + 1);
    }
    release = () => {};
    const beforePending = requests;
    await submit.click();
    await expect(page.getByRole("button", { name: "Sending…" })).toBeDisabled();
    await expect.poll(() => requests).toBe(beforePending + 1);
    release!();
    release = undefined;
    await expect(submit).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: path.join(evidence, `recovery-feedback-${viewport.width}.png`), animations: "disabled" });
  });
}

test("all auth headers share measured spacing across desktop mobile and short viewports", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 1440, height: 600 }, { width: 390, height: 500 }]) {
    await page.setViewportSize(viewport);
    for (const route of ["/sign-in", "/sign-up", "/forgot-password", "/reset-password", "/sign-in?message=confirmed"]) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expect(page.locator("h1")).toBeVisible();
      const spacing = await page.evaluate(() => {
        const logo = document.querySelector('a[aria-label="Morrow home"]')!.getBoundingClientRect();
        const heading = document.querySelector("h1")!;
        return {
          logoGap: heading.getBoundingClientRect().top - logo.bottom,
          descriptionGap: heading.nextElementSibling!.getBoundingClientRect().top - heading.getBoundingClientRect().bottom,
          overflow: document.documentElement.scrollWidth > innerWidth,
          logoCount: document.querySelectorAll('a[aria-label="Morrow home"]').length,
        };
      });
      expect(spacing).toEqual({ logoGap: 24, descriptionGap: 8, overflow: false, logoCount: 1 });
      await page.getByLabel("Email", { exact: true }).or(page.getByLabel("New password", { exact: true })).focus();
      if (viewport.height >= 844 && !route.includes("?")) {
        await page.screenshot({ path: path.join(evidence, `${route.slice(1)}-${viewport.width}.png`), animations: "disabled" });
      }
    }
  }
});

async function seedMockSession(page: Page) {
  // Synthetic session for the preview only. No real identity or live write.
  process.loadEnvFile(".env.local");
  const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!);
  const user = { id: "00000000-0000-0000-0000-000000000001", email: "fixture@example.com", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  const token = [ { alg: "HS256", typ: "JWT" }, { sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600, aud: "authenticated" } ].map(part => Buffer.from(JSON.stringify(part)).toString("base64url")).join(".") + ".fixture";
  const value = "base64-" + Buffer.from(JSON.stringify({ access_token: token, refresh_token: "fixture-refresh", token_type: "bearer", expires_at: Math.floor(Date.now() / 1000) + 3600, user })).toString("base64url");
  await page.evaluate(({ name, value }) => { document.cookie = `${name}=${value}; path=/; SameSite=Lax`; }, { name: `sb-${url.hostname.split(".")[0]}-auth-token`, value });
  return user;
}

test("email-change request closes its dialog, toasts once, and keeps pending instructions", async ({ page }) => {
  const localSnapshots = {
    ideas: '[{"id":"local-idea","text":"Keep this idea"}]',
    content: '[{"id":"local-draft","body":"Keep this draft"}]',
    workspace: '{"version":1,"ideas":[],"content":[]}',
  };
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/auth-preview", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");
    const open = page.getByRole("button", { name: "Change email" });
    await expect.poll(() => open.evaluate(element =>
      Object.entries(element).some(([key, value]) => key.startsWith("__reactProps") && typeof value.onClick === "function")
    ), { timeout: 60_000 }).toBe(true);
    const user = await seedMockSession(page);
    let requests = 0;
    await page.route("**/auth/v1/**", route => {
      if (route.request().method() === "PUT") {
        requests++;
        return route.fulfill({ status: 200, json: { ...user, new_email: "next@example.test" } });
      }
      return route.fulfill({ status: 200, json: user });
    });
    await page.evaluate(values => {
      localStorage.setItem("morrow:ideas", values.ideas);
      localStorage.setItem("morrow:content", values.content);
      localStorage.setItem("morrow.workspace.v1", values.workspace);
    }, localSnapshots);
    await open.click();
    await page.getByLabel("New email").fill("next@example.test");
    await page.getByRole("button", { name: "Update email" }).click();
    const notifications = page.getByRole("region", { name: "Notifications (Alt+T)" });
    await expect(notifications.getByText("Email change requested", { exact: true })).toHaveCount(1);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(open).toBeFocused();
    await expect(page.getByRole("status").filter({ hasText: "Check both inboxes to confirm your new email." })).toBeVisible();
    expect(requests).toBe(1);
    await expect.poll(() => page.evaluate(() => ({
      ideas: localStorage.getItem("morrow:ideas"),
      content: localStorage.getItem("morrow:content"),
      workspace: localStorage.getItem("morrow.workspace.v1"),
    }))).toEqual(localSnapshots);
  }
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`toast ${reducedMotion}`, () => {
  test.use({ hasTouch: reducedMotion === "reduce" });
  test(`password success toast is event-only and pauses/dismisses (${reducedMotion})`, async ({ page }) => {
    await page.setViewportSize(reducedMotion === "reduce" ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion });
    await page.goto("/auth-preview", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: "Set or change password" })).toBeVisible();
    await expect.poll(() => page.getByRole("button", { name: "Set or change password" }).evaluate(element =>
      Object.entries(element).some(([key, value]) => key.startsWith("__reactProps") && typeof value.onClick === "function")
    ), { timeout: 60_000 }).toBe(true);
    const user = await seedMockSession(page);
    let reject = true;
    let updates = 0;
    await page.route("**/auth/v1/**", route => {
      if (route.request().method() === "PUT") {
        updates++;
        if (reject) return route.fulfill({ status: 429, json: { code: "over_request_rate_limit", msg: "private detail" } });
      }
      return route.fulfill({ json: user });
    });
    const open = page.getByRole("button", { name: "Set or change password" });
    await open.click();
    await expect(page.getByRole("dialog", { name: "Update password" })).toBeVisible();
    await readyForm(page);
    const password = page.getByLabel("New password", { exact: true });
    const confirmation = page.getByLabel("Confirm password", { exact: true });
    await password.fill("fixture-password");
    await confirmation.fill("fixture-password");
    await confirmation.press("Enter");
    await expect(page.locator('[data-variant="inline"][role="alert"]')).toContainText("Too many requests");
    await expect(password).toHaveValue("fixture-password");
    await expect(confirmation).toHaveValue("fixture-password");
    await expect(page.getByText("Password updated", { exact: true })).toHaveCount(0);
    reject = false;
    await confirmation.press("Enter");
    const toast = page.getByRole("region", { name: "Notifications (Alt+T)" });
    await expect(toast.getByText("Password updated", { exact: true })).toHaveCount(1);
    await toast.getByText("Password updated", { exact: true }).hover({ force: true });
    await expect(toast.locator("li")).toHaveAttribute("data-expanded", "true");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator('[data-variant="inline"][role="alert"]')).toHaveCount(0);
    await expect(open).toBeFocused();
    expect(updates).toBe(2);
    await page.waitForTimeout(5200);
    await expect(toast.getByText("Password updated", { exact: true })).toBeVisible();
    await page.mouse.move(0, 0);
    await page.keyboard.press("Alt+t");
    await expect(toast.getByRole("button", { name: "Dismiss notification" })).toBeFocused();
    await page.waitForTimeout(5200);
    await expect(toast.getByText("Password updated", { exact: true })).toBeVisible();
    await page.screenshot({ path: path.join(evidence, `password-toast-${reducedMotion}.png`), animations: "disabled" });
    await page.keyboard.press("Enter");
    await expect(toast.getByText("Password updated", { exact: true })).toHaveCount(0);
    // An unrelated rerender and reload/query do not replay completed events.
    await page.getByRole("button", { name: "Change email" }).click();
    await page.keyboard.press("Escape");
    await expect(toast.getByText("Password updated", { exact: true })).toHaveCount(0);
    await page.goto("/auth-preview?message=password-updated", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("Password updated", { exact: true })).toHaveCount(0);
    await seedMockSession(page);
    await expect.poll(() => open.evaluate(element => Object.keys(element).some(key => key.startsWith("__reactProps"))), { timeout: 60_000 }).toBe(true);
    await open.click();
    await password.fill("fixture-password");
    await confirmation.fill("fixture-password");
    await confirmation.press("Enter");
    await expect(toast.getByText("Password updated", { exact: true })).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(toast.getByText("Password updated", { exact: true })).toHaveCount(0, { timeout: 7000 });
  });
  });
}
