import fs from "node:fs/promises"
import path from "node:path"
import { test, expect } from "@playwright/test"

const evidenceDir = process.env.MORROW_AUTH_ARTIFACT_DIR
  ? path.resolve(process.env.MORROW_AUTH_ARTIFACT_DIR)
  : path.resolve("artifacts/auth-review")
const notice = "Existing ideas and drafts are stored in this browser and remain available when you sign out or switch accounts."

test.beforeAll(async () => fs.mkdir(evidenceDir, { recursive: true }))
test.setTimeout(120_000)

test("sign-in and signup remain usable at desktop and mobile widths", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/sign-in", { waitUntil: "domcontentloaded" })
  await page.waitForLoadState("networkidle")
  await expect(page.getByRole("heading", { name: "Sign in to Morrow." })).toBeVisible()
  await expect(page.getByText("Google availability could not be checked. Continuing will not change project settings.", { exact: true })).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Forgot password?" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible()
  await page.getByLabel("Email").focus()
  await expect(page.getByLabel("Email")).toBeFocused()
  await page.getByLabel("Password", { exact: true }).fill("fixture-password")
  await page.getByRole("button", { name: "Show password" }).click()
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text")
  await page.getByRole("button", { name: "Hide password" }).click()
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "password")
  await page.screenshot({ path: path.join(evidenceDir, "sign-in-desktop.png"), fullPage: true, animations: "disabled", timeout: 60_000 })
  await page.goto("/sign-up", { waitUntil: "domcontentloaded" })
  await page.waitForLoadState("networkidle")
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible()
  await expect(page.getByText("Google availability could not be checked. Continuing will not change project settings.", { exact: true })).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible()
  await page.screenshot({ path: path.join(evidenceDir, "sign-up-desktop.png"), fullPage: true, animations: "disabled", timeout: 60_000 })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/sign-in", { waitUntil: "domcontentloaded" })
  await page.waitForLoadState("networkidle")
  await expect(page.getByLabel("Email")).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: path.join(evidenceDir, "sign-in-mobile.png"), fullPage: false, animations: "disabled", timeout: 60_000 })
})

test("auth custom validation focuses fields, corrects errors, and keeps values after a provider rejection", async ({ page }) => {
  let signupCalls = 0
  await page.route("**/auth/v1/signup*", async route => {
    const request = route.request()
    if (request.method() === "POST") signupCalls += 1
    await route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ error_code: "weak_password", msg: "Password does not meet the project policy." }),
    })
  })

  for (const [index, viewport] of [{ width: 1280, height: 900 }, { width: 390, height: 844 }].entries()) {
    await page.setViewportSize(viewport)
    await page.goto("/sign-in", { waitUntil: "domcontentloaded" })
    await expect(page.getByRole("heading", { name: "Sign in to Morrow." })).toBeVisible()
    await expect(page.locator("#auth-password-requirements")).toHaveCount(0)

    await page.goto("/sign-up", { waitUntil: "domcontentloaded" })
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible()
    const email = page.getByLabel("Email")
    const password = page.getByLabel("Password", { exact: true })
    const confirmation = page.getByLabel("Confirm password")
    const submit = page.getByRole("button", { name: "Create account" })
    await expect(submit).toBeEnabled()
    expect(await page.locator("form").first().evaluate(form => (form as HTMLFormElement).noValidate)).toBe(true)
    await expect(email).toHaveAttribute("type", "email")
    await expect(email).toHaveAttribute("autocomplete", "email")
    await expect(email).toHaveValue("")
    await expect(password).toHaveValue("")
    await expect(confirmation).toHaveValue("")
    expect(signupCalls).toBe(index)

    await submit.click()
    await expect(page.getByText("Enter your email address.", { exact: true })).toBeVisible()
    await expect(page.getByText("Enter your password.", { exact: true })).toBeVisible()
    await expect(page.getByText("Confirm your password.", { exact: true })).toBeVisible()
    await expect(email).toBeFocused()
    expect(signupCalls).toBe(index)
    expect(signupCalls).toBe(index)

    await email.fill("not-an-email")
    await password.fill("fixture-password")
    await confirmation.fill("different-password")
    await confirmation.blur()
    await expect(page.getByText("Enter an email address in the format you@example.com.", { exact: true })).toBeVisible()
    await expect(page.getByText("Passwords do not match.", { exact: true })).toBeVisible()
    await expect(confirmation).toHaveAttribute("aria-invalid", "true")

    await email.fill("fixture@example.com")
    await confirmation.fill("fixture-password")
    await confirmation.press("Enter")
    await expect(page.getByRole("alert").filter({ hasText: "password wasn’t accepted" })).toBeVisible()
    await expect(page.getByText("This password doesn’t meet the account’s security requirements. Try a different password.", { exact: true })).toBeVisible()
    await expect(email).toHaveValue("fixture@example.com")
    await expect(password).toHaveValue("fixture-password")
    await expect(confirmation).toHaveValue("fixture-password")
    expect(signupCalls).toBe(index + 1)
  }
})

test("new-password guidance matches the six-character project policy on auth and account forms", async ({ page }) => {
  await page.route("**/auth/v1/**", route => route.abort())

  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await page.goto("/sign-up", { waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle")
    const signupPassword = page.getByLabel("Password", { exact: true })
    const signupRequirements = page.locator("#auth-password-requirements")
    await expect(signupRequirements).toContainText("At least 6 characters")
    await expect(signupRequirements.locator("li")).toHaveAttribute("data-satisfied", "false")
    await expect(signupPassword).toHaveAttribute("aria-describedby", /auth-password-requirements/)
    await expect(signupRequirements).not.toContainText(/uppercase|lowercase|number|symbol|leaked/i)

    await signupPassword.fill("x".repeat(5))
    await signupPassword.blur()
    await expect(page.getByText("Use at least 6 characters.", { exact: true })).toBeVisible()
    await expect(signupRequirements.locator("li")).toHaveAttribute("data-satisfied", "false")
    await signupPassword.fill("x".repeat(6))
    await expect(page.getByText("Use at least 6 characters.", { exact: true })).toBeHidden()
    await expect(signupRequirements.locator("li")).toHaveAttribute("data-satisfied", "true")

    await page.goto("/auth-preview?form=reset-password", { waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("heading", { name: "Choose a new password." })).toBeVisible()
    const resetPassword = page.getByLabel("New password", { exact: true })
    await page.getByRole("button", { name: "Show password" }).click()
    await expect(resetPassword).toHaveAttribute("type", "text")
    await page.getByRole("button", { name: "Hide password" }).click()
    await expect(resetPassword).toHaveAttribute("type", "password")
    const resetRequirements = page.locator("#auth-password-requirements")
    const resetConfirmation = page.getByLabel("Confirm new password")
    await expect(resetRequirements).toBeVisible()
    await expect(resetRequirements.locator("li")).toHaveAttribute("data-satisfied", "false")
    await expect(resetConfirmation).not.toHaveAttribute("aria-invalid", "true")
    await resetPassword.fill("x".repeat(5))
    await resetPassword.blur()
    await expect(page.getByText("Use at least 6 characters.", { exact: true })).toBeVisible()
    await expect(page.locator("#auth-confirm-error")).toHaveCount(0)
    await resetPassword.fill("x".repeat(6))
    await expect(page.getByText("Use at least 6 characters.", { exact: true })).toBeHidden()
    await expect(resetRequirements.locator("li")).toHaveAttribute("data-satisfied", "true")
    await resetConfirmation.fill("different")
    await resetConfirmation.blur()
    await expect(page.getByText("Passwords do not match.", { exact: true })).toBeVisible()
    await resetPassword.fill("another-valid-password")
    await expect(page.getByText("Passwords do not match.", { exact: true })).toBeVisible()
    await resetConfirmation.fill("another-valid-password")
    await expect(page.getByText("Passwords do not match.", { exact: true })).toBeHidden()
    await expect(page.getByRole("button", { name: "Reset password" })).toBeEnabled()

    await page.goto("/auth-preview", { waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("heading", { name: "Review account" })).toBeVisible()
    await page.getByRole("button", { name: "Set or change password" }).click()
    const accountPassword = page.getByLabel("New password", { exact: true })
    const accountConfirmation = page.getByLabel("Confirm password")
    const accountRequirements = page.locator("#account-password-requirements")
    await expect(accountRequirements.locator("li")).toHaveAttribute("data-satisfied", "false")
    await expect(accountConfirmation).not.toHaveAttribute("aria-invalid", "true")
    await expect(page.getByText("Confirm your password.", { exact: true })).toHaveCount(0)
    await accountPassword.fill("x".repeat(3))
    await accountPassword.blur()
    await expect(page.getByText("Use at least 6 characters.", { exact: true })).toBeVisible()
    await expect(page.getByText("Confirm your password.", { exact: true })).toHaveCount(0)
    await accountPassword.fill("x".repeat(6))
    await expect(page.getByText("Use at least 6 characters.", { exact: true })).toBeHidden()
    await expect(accountRequirements.locator("li")).toHaveAttribute("data-satisfied", "true")
    await accountConfirmation.fill("different")
    await accountConfirmation.blur()
    await expect(page.getByText("Passwords do not match.", { exact: true })).toBeVisible()
    await accountPassword.fill("another-valid-password")
    await expect(page.getByText("Passwords do not match.", { exact: true })).toBeVisible()
    await accountConfirmation.fill("another-valid-password")
    await expect(page.getByText("Passwords do not match.", { exact: true })).toBeHidden()
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", viewport.width)
  }
})

test("signed-out You offers concise account entry and keeps safe return routes", async ({ page }) => {
  await page.route("**/auth/v1/**", route => route.abort())
  for (const [index, viewport] of [{ width: 1280, height: 900 }, { width: 390, height: 844 }].entries()) {
    await page.setViewportSize(viewport)
    await page.goto("/settings", { waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("heading", { name: "You", exact: true })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Sign in to your account" })).toBeVisible()
    await expect(page.getByText("Manage your account and sign-in options.", { exact: true })).toBeVisible()
    await expect(page.getByText(/Existing ideas and drafts are stored in this browser/i)).toHaveCount(0)
    await expect(page.getByText("Device-local workspace", { exact: true })).toHaveCount(0)
    await expect(page.getByRole("link", { name: "Sign in", exact: true })).toHaveAttribute("href", "/sign-in?next=%2Fsettings")
    await expect(page.getByRole("link", { name: "Create account", exact: true })).toHaveAttribute("href", "/sign-up?next=%2Fsettings")
    await page.keyboard.press("Tab")
    const signIn = page.getByRole("link", { name: "Sign in", exact: true })
    await signIn.focus()
    await expect(signIn).toBeFocused()
    await expect(signIn).toHaveCSS("outline-style", "none")
    await expect(signIn).toHaveCSS("--tw-ring-offset-width", "2px")
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", viewport.width)
    await page.screenshot({ path: path.join(evidenceDir, `you-signed-out-${index ? "mobile" : "desktop"}.png`), fullPage: false, animations: "disabled", timeout: 60_000 })
  }
  await page.getByRole("link", { name: "Sign in", exact: true }).press("Enter")
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fsettings$/)
})

test("auth visual panel stays fixed while the form resolves from Suspense", async ({ page }) => {
  const hydrationErrors: string[] = []
  page.on("console", message => {
    if (message.type() === "error" && /hydration|didn.t match/i.test(message.text())) {
      hydrationErrors.push(message.text())
    }
  })

  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.setViewportSize(viewport)
    await page.goto("/sign-up?reviewDelay=1", { waitUntil: "commit" })
    const panel = page.locator(".auth-visual-panel")
    await expect(page.getByRole("status").filter({ hasText: "Loading account form" })).toBeVisible()
    await expect(panel).toHaveCount(1)
    const initial = await panel.evaluate(element => ({
      box: (() => {
        const { x, y, width, height } = element.getBoundingClientRect()
        return { x, y, width, height }
      })(),
      paths: Array.from(element.querySelectorAll("path"), path => path.getAttribute("d")),
      gradients: Array.from(element.querySelectorAll("linearGradient"), gradient => gradient.id),
    }))
    await page.screenshot({ path: path.join(evidenceDir, `auth-panel-${viewport.width}-loading.png`), fullPage: true, animations: "disabled", timeout: 60_000 })

    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible()
    await expect(panel).toHaveCount(1)
    const resolved = await panel.evaluate(element => ({
      box: (() => {
        const { x, y, width, height } = element.getBoundingClientRect()
        return { x, y, width, height }
      })(),
      paths: Array.from(element.querySelectorAll("path"), path => path.getAttribute("d")),
      gradients: Array.from(element.querySelectorAll("linearGradient"), gradient => gradient.id),
    }))
    expect(resolved).toEqual(initial)
    await expect(panel.locator(".auth-visual-warp")).toHaveCount(0)
    await page.screenshot({ path: path.join(evidenceDir, `auth-panel-${viewport.width}-resolved.png`), fullPage: true, animations: "disabled", timeout: 60_000 })
  }
  expect(hydrationErrors).toEqual([])
})

test("auth keeps the authored visual panel when WebGL is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    const withoutWebGL = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (typeof type === "string" && /^webgl/i.test(type)) return null
      return Reflect.apply(original, this, [type, ...args])
    }
    HTMLCanvasElement.prototype.getContext = withoutWebGL as typeof original
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/sign-up", { waitUntil: "domcontentloaded" })
  await page.waitForLoadState("networkidle")
  const panel = page.locator(".auth-visual-panel")
  await expect(panel.locator(".auth-visual-art")).toBeVisible()
  await expect(panel.locator(".auth-visual-art path")).toHaveCount(5)
  await expect(panel.locator(".auth-visual-warp, canvas")).toHaveCount(0)
  await page.screenshot({ path: path.join(evidenceDir, "auth-static-fallback-no-webgl.png"), fullPage: true, animations: "disabled", timeout: 60_000 })
})

test("You account preserves all device-local storage and explains its visibility policy", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1024 })
  const localSnapshots = {
    ideas: '[{"id":"local-idea","text":"Keep this idea"}]',
    content: '[{"id":"local-draft","title":"Keep this draft","body":"Do not move it"}]',
    workspace: '{"version":1,"ideas":[],"content":[]}',
  }
  await page.goto("/", { waitUntil: "domcontentloaded" })
  await page.evaluate(values => {
    localStorage.setItem("morrow:ideas", values.ideas)
    localStorage.setItem("morrow:content", values.content)
    localStorage.setItem("morrow.workspace.v1", values.workspace)
  }, localSnapshots)

  await page.goto("/settings", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible()
  await expect(page.getByText(notice, { exact: true })).toBeVisible()
  await expect(page.getByText(/account-private cloud storage and device-cache isolation are future requirements/i)).toBeVisible()
  await expect.poll(() => page.evaluate(() => ({
    ideas: localStorage.getItem("morrow:ideas"),
    content: localStorage.getItem("morrow:content"),
    workspace: localStorage.getItem("morrow.workspace.v1"),
  }))).toEqual(localSnapshots)
  await page.screenshot({ path: path.join(evidenceDir, "you-account-desktop.png"), fullPage: true, animations: "disabled", timeout: 60_000 })

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByText(notice, { exact: true })).toBeVisible()
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390)
  await page.screenshot({ path: path.join(evidenceDir, "you-account-mobile.png"), fullPage: false, animations: "disabled", timeout: 60_000 })
})

test("You account dialogs use inline validation and retain values on desktop and mobile", async ({ page }) => {
  await page.route("**/auth/v1/**", route => route.abort())
  for (const [index, viewport] of [{ width: 1280, height: 900 }, { width: 390, height: 844 }].entries()) {
    await page.setViewportSize(viewport)
    await page.goto("/auth-preview", { waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("heading", { name: "Review account" })).toBeVisible()
    await expect(page.getByText("Google availability couldn’t be checked. You can still try to connect.", { exact: true })).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Change email" })).toBeVisible()

    await page.getByRole("button", { name: "Change email" }).click()
    const email = page.getByLabel("New email")
    await expect(page.getByText("Current email", { exact: true })).toBeVisible()
    const currentEmail = page.getByRole("dialog").locator("p").filter({ hasText: "review@example.com" })
    await expect(currentEmail).toBeVisible()
    await expect(currentEmail).toHaveJSProperty("tagName", "P")
    await expect(email).toHaveAttribute("type", "email")
    await expect(email).toHaveAttribute("autocomplete", "email")
    await expect(email).toHaveAttribute("placeholder", "Enter your new email address")
    expect(await email.locator("xpath=ancestor::*[@data-slot='field']").evaluate(node => getComputedStyle(node).gap)).toBe("8px")
    expect(await email.evaluate(node => (node as HTMLInputElement).form?.noValidate)).toBe(true)
    await page.screenshot({ path: path.join(evidenceDir, `account-email-dialog-${index ? "mobile" : "desktop"}.png`), fullPage: false, animations: "disabled", timeout: 60_000 })

    await page.getByRole("button", { name: "Update email" }).click()
    await expect(page.getByText("Enter your new email address.", { exact: true })).toBeVisible()
    await expect(email).toBeFocused()
    await email.fill("bad-email")
    await page.getByRole("button", { name: "Update email" }).click()
    await expect(page.getByText("Enter an email address in the format you@example.com.", { exact: true })).toBeVisible()
    await expect(email).toHaveValue("bad-email")
    await email.fill("new@example.com")
    await expect(page.getByText("Enter an email address in the format you@example.com.", { exact: true })).toBeHidden()
    expect(await email.evaluate(node => getComputedStyle(node).boxShadow)).not.toBe("none")
    await page.getByRole("button", { name: "Update email" }).click()
    await expect(page.getByRole("alert")).toBeVisible()
    await expect(email).toHaveValue("new@example.com")
    await page.getByRole("button", { name: "Cancel" }).click()

    await page.getByRole("button", { name: "Set or change password" }).click()
    const password = page.getByLabel("New password")
    const confirmation = page.getByLabel("Confirm password")
    await expect(password).toHaveAttribute("autocomplete", "new-password")
    await expect(password).toHaveAttribute("placeholder", "Create a new password")
    await page.screenshot({ path: path.join(evidenceDir, `account-password-dialog-${index ? "mobile" : "desktop"}.png`), fullPage: false, animations: "disabled", timeout: 60_000 })

    await password.fill("fixture-password")
    await confirmation.fill("different-password")
    await page.getByRole("button", { name: "Save password" }).click()
    await expect(page.getByText("Passwords do not match.", { exact: true })).toBeVisible()
    await expect(confirmation).toHaveAttribute("aria-invalid", "true")
    await confirmation.fill("fixture-password")
    await expect(page.getByText("Passwords do not match.", { exact: true })).toBeHidden()
    await confirmation.press("Enter")
    await expect(page.getByRole("alert")).toBeVisible()
    await expect(page.getByText("We couldn’t update your account. Your current details remain in place. Please try again.", { exact: true })).toBeVisible()
    await expect(password).toHaveValue("fixture-password")
    await expect(confirmation).toHaveValue("fixture-password")
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", viewport.width)
    await page.keyboard.press("Escape")
    await expect(page.getByRole("button", { name: "Set or change password" })).toBeVisible()
    if (index === 1) {
      await page.getByRole("button", { name: "Sign out", exact: true }).click()
      await expect(page.getByRole("dialog", { name: "Sign out of Morrow?" })).toBeVisible()
      await expect(page.getByText("Your saved ideas and drafts will remain in this browser.", { exact: true })).toBeVisible()
      await page.screenshot({ path: path.join(evidenceDir, "account-sign-out-dialog-mobile.png"), fullPage: false, animations: "disabled", timeout: 60_000 })
      await page.getByRole("button", { name: "Cancel" }).click()
    }
  }
})

test("sign-out confirms only when a mounted editor has unsaved work and preserves local data", async ({ page }) => {
  await page.route("**/auth/v1/**", route => route.abort())
  for (const [index, viewport] of [{ width: 1280, height: 900 }, { width: 390, height: 844 }].entries()) {
    await page.setViewportSize(viewport)
    await page.goto("/auth-preview?unsaved=1", { waitUntil: "domcontentloaded" })
    await page.waitForLoadState("networkidle")
    await page.evaluate(() => {
      localStorage.setItem("morrow:ideas", '[{"id":"fixture-idea","text":"Keep me"}]')
      localStorage.setItem("morrow:content", '[{"id":"fixture-draft","body":"Keep this draft"}]')
      localStorage.setItem("morrow.workspace.v1", '{"version":1,"ideas":[],"content":[]}')
    })
    const signOut = page.locator("button").filter({ hasText: /^Sign out$/ }).last()
    await expect(signOut).toHaveCount(1)
    if (index === 0) await signOut.evaluate(button => {
      button.style.display = "inline-flex"
      if (button.parentElement) button.parentElement.style.display = "block"
    })
    await signOut.click()
    await expect(page.getByRole("dialog", { name: "Sign out of Morrow?" })).toBeVisible()
    await page.screenshot({ path: path.join(evidenceDir, `account-sign-out-${index ? "mobile" : "desktop"}.png`), fullPage: false, animations: "disabled", timeout: 60_000 })
    await page.getByRole("button", { name: "Sign out", exact: true }).click()
    await expect(page.getByRole("dialog", { name: "Unsaved changes" })).toBeVisible()
    await page.getByRole("button", { name: "Cancel" }).click()
    await expect(page.getByRole("dialog", { name: "Unsaved changes" })).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => [
      localStorage.getItem("morrow:ideas"),
      localStorage.getItem("morrow:content"),
      localStorage.getItem("morrow.workspace.v1"),
    ])).toEqual([
      '[{"id":"fixture-idea","text":"Keep me"}]',
      '[{"id":"fixture-draft","body":"Keep this draft"}]',
      '{"version":1,"ideas":[],"content":[]}',
    ])
  }
})

test("malicious OAuth callback links cannot send the browser outside Morrow", async ({ page }) => {
  await page.goto("/auth/callback?next=%2F%2Fevil.example")
  await expect(page).toHaveURL(/\/sign-in\?message=auth-error$/)
  expect(new URL(page.url()).hostname).not.toBe("evil.example")
})

test("expired email links show safe recovery guidance without retaining the auth fragment", async ({ page }) => {
  await page.goto("/sign-in#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired")

  await expect(page.getByRole("alert").filter({ hasText: "This email link has expired or was already used." })).toContainText("This email link has expired or was already used. Request a fresh confirmation email and try again.")
  await expect(page).toHaveURL(/\/sign-in$/)
})

test("confirmed signup feedback is announced as success, not an error", async ({ page }) => {
  await page.goto("/sign-in?message=confirmed")

  await expect(page.getByRole("status").filter({ hasText: "Your email was confirmed. Sign in to continue." })).toBeVisible()
  await expect(page.locator('[role="alert"]:not(#__next-route-announcer__)')).toHaveCount(0)
})

test("Google link failure does not blame disabled provider settings", async ({ page }) => {
  await page.goto("/settings?auth=google-link-failed")

  const alert = page.locator('[role="alert"][data-variant="inline"]')
  await expect(alert).toContainText("Google is enabled, but Morrow could not start linking this account.")
  await expect(alert).toContainText("Your account and device-local work are unchanged.")
})

test("email-change pending instructions persist and verified completion toasts once", async ({ page }) => {
  const localSnapshots = {
    ideas: '[{"id":"local-idea","text":"Keep this idea"}]',
    content: '[{"id":"local-draft","body":"Keep this draft"}]',
    workspace: '{"version":1,"ideas":[],"content":[]}',
  }
  for (const [index, viewport] of [{ width: 1280, height: 900 }, { width: 390, height: 844 }].entries()) {
    await page.setViewportSize(viewport)
    let consumeCalls = 0
    let releaseConsume: (() => void) | undefined
    const consumeGate = new Promise<void>(resolve => { releaseConsume = resolve })
    await page.route("**/auth/email-change/consume", async route => {
      consumeCalls++
      await consumeGate
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, userId: "review-fixture", email: "updated@example.test" }),
      })
    })
    await page.goto("/auth-preview?pending=1", { waitUntil: "domcontentloaded" })
    await page.evaluate(values => {
      localStorage.setItem("morrow:ideas", values.ideas)
      localStorage.setItem("morrow:content", values.content)
      localStorage.setItem("morrow.workspace.v1", values.workspace)
    }, localSnapshots)
    await expect(page.getByRole("status").filter({ hasText: "Check both inboxes to confirm your new email." })).toBeVisible()

    await page.goto("/auth-preview?pending=1&emailStage=other", { waitUntil: "domcontentloaded" })
    await expect(page.getByRole("status").filter({ hasText: "Confirm the link in your other inbox to finish." })).toBeVisible()
    await expect(page).toHaveURL(/\/auth-preview\?pending=1$/)
    // This preview flag supplies the server-verified pending state for the fixture.
    await page.goto("/auth-preview?pending=1", { waitUntil: "domcontentloaded" })
    await expect(page.getByRole("status").filter({ hasText: "Confirm the link in your other inbox to finish." })).toBeVisible()

    const event = `00000000-0000-4000-8000-00000000000${index}`
    await page.goto(`/auth-preview?email=${encodeURIComponent("before@example.test")}&emailUpdatedEvent=${event}`, { waitUntil: "domcontentloaded" })
    await expect(page.getByText("before@example.test", { exact: true })).toBeVisible()
    await expect.poll(() => consumeCalls).toBe(1)
    const navigationCount = await page.evaluate(() => performance.getEntriesByType("navigation").length)
    releaseConsume?.()
    releaseConsume = undefined
    await expect(page.getByText("Email updated", { exact: true })).toHaveCount(1)
    await expect(page).toHaveURL(/\/auth-preview$/)
    await expect(page.getByText("updated@example.test", { exact: true })).toBeVisible()
    expect(consumeCalls).toBe(1)
    expect(await page.evaluate(() => performance.getEntriesByType("navigation").length)).toBe(navigationCount)
    await page.reload({ waitUntil: "domcontentloaded" })
    await expect(page.getByText("Email updated", { exact: true })).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => ({
      ideas: localStorage.getItem("morrow:ideas"),
      content: localStorage.getItem("morrow:content"),
      workspace: localStorage.getItem("morrow.workspace.v1"),
    }))).toEqual(localSnapshots)
  }
})
