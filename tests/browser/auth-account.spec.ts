import fs from "node:fs/promises"
import path from "node:path"
import { test, expect } from "@playwright/test"

const evidenceDir = process.env.MORROW_AUTH_ARTIFACT_DIR
  ? path.resolve(process.env.MORROW_AUTH_ARTIFACT_DIR)
  : path.resolve("artifacts/auth-review")
const notice = "Existing ideas and drafts are stored in this browser and remain available when you sign out or switch accounts."

test.beforeAll(async () => fs.mkdir(evidenceDir, { recursive: true }))
test.setTimeout(120_000)

test("sign-in and signup keep the device-local policy visible at desktop and mobile widths", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/sign-in", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Sign in to Morrow." })).toBeVisible()
  await expect(page.getByText(notice, { exact: true })).toBeVisible()
  await page.getByLabel("Email").focus()
  await expect(page.getByLabel("Email")).toBeFocused()
  await page.screenshot({ path: path.join(evidenceDir, "sign-in-desktop.png"), fullPage: true, animations: "disabled", timeout: 60_000 })
  await page.goto("/sign-up", { waitUntil: "domcontentloaded" })
  await expect(page.getByRole("heading", { name: "Create your Morrow account." })).toBeVisible()
  await expect(page.getByText(notice, { exact: true })).toBeVisible()
  await page.screenshot({ path: path.join(evidenceDir, "sign-up-desktop.png"), fullPage: true, animations: "disabled", timeout: 60_000 })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/sign-in", { waitUntil: "domcontentloaded" })
  await expect(page.getByText(notice, { exact: true })).toBeVisible()
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390)
  await page.screenshot({ path: path.join(evidenceDir, "sign-in-mobile.png"), fullPage: false, animations: "disabled", timeout: 60_000 })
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

  const alert = page.getByRole("alert")
  await expect(alert).toContainText("Google is enabled, but Morrow could not start linking this account.")
  await expect(alert).toContainText("Your account and device-local work are unchanged.")
})
