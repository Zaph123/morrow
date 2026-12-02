import { test, expect, type Page } from "@playwright/test"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"

const stamp = "2020-01-02T03:04:05.000Z"
const longDraft = "A deliberate writing surface should leave room for the thought to change.\n\nKeep the full paragraphs intact while the editor reflows across screens. This second paragraph confirms that the complete text remains available after saving and reopening."
const legacyIdea = {
  id: "idea-legacy",
  text: "A small idea that can grow into a longer piece.",
  status: "active",
  createdAt: stamp,
  updatedAt: stamp,
  retainedIdeaField: "keep this",
}
const legacyDraft = {
  id: "legacy-draft",
  title: "Speed vs clarity",
  body: "Most tools are built to help you finish faster. The good ones help you notice what you actually think before you start.",
  status: "draft",
  platform: "linkedin",
  sourceIdeaId: "idea-legacy",
  createdAt: stamp,
  updatedAt: stamp,
  retainedMetadata: { owner: "synthetic" },
}
const workspaceIdea = {
  id: "idea-workspace",
  body: "A workspace idea that should remain separate from legacy data.",
  createdAt: stamp,
  updatedAt: stamp,
}
const workspaceDraft = {
  id: "workspace-draft",
  title: "Speed vs clarity",
  body: "Most tools are built to help you finish faster. The good ones help you notice what you actually think before you start.",
  status: "draft",
  platform: "linkedin",
  sourceIdeaId: "idea-workspace",
  createdAt: stamp,
  updatedAt: stamp,
  retainedMetadata: { owner: "synthetic" },
}
const fixture = {
  "morrow:ideas": JSON.stringify([legacyIdea]),
  "morrow:content": JSON.stringify([legacyDraft]),
  "morrow.workspace.v1": JSON.stringify({ version: 1, ideas: [workspaceIdea], content: [workspaceDraft], retained: "keep workspace root" }),
}

async function seed(page: Page) {
  await page.addInitScript((values) => {
    if (sessionStorage.getItem("phase4-seeded")) return
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value)
    sessionStorage.setItem("phase4-seeded", "yes")
  }, fixture)
}

async function stored(page: Page, key: string) {
  return page.evaluate((storageKey) => localStorage.getItem(storageKey), key)
}

async function blockOneWrite(page: Page, key: string) {
  await page.evaluate((storageKey) => {
    const original = Storage.prototype.setItem
    let shouldFail = true
    Storage.prototype.setItem = function (name, value) {
      if (shouldFail && name === storageKey) {
        shouldFail = false
        throw new DOMException("Synthetic quota", "QuotaExceededError")
      }
      return original.call(this, name, value)
    }
  }, key)
}

async function waitForEditor(page: Page) {
  await expect(page.getByRole("textbox", { name: "Draft content" })).toBeVisible()
}

async function capture(page: Page, name: string, sourceRelativePath: string, rootSelector = ".studio-writing-surface") {
  const viewport = page.viewportSize()!
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator(rootSelector).first()).toBeVisible()
  const output = await page.screenshot({ animations: "disabled" })
  const measurements = await page.evaluate((isStart) => {
    const selectors = isStart
      ? [".studio-start", ".studio-start-page-title", ".studio-start-layout", ".studio-start-intro", ".studio-start-primary", ".studio-start-options", ".studio-resume", ".studio-resume-card", ".studio-resume-preview"]
      : [".studio-writing-surface", ".studio-editor-toolbar", ".studio-editor-title", ".studio-editor-actions", ".studio-platform-control-desktop", ".studio-platform-control-mobile", ".studio-writing-card", ".studio-source-context", ".studio-writing-body", ".studio-writing-footer"]
    return Object.fromEntries(selectors.map((selector) => {
      const node = document.querySelector(selector)
      if (!node) return [selector, null]
      const style = getComputedStyle(node)
      return [selector, {
        bounds: node.getBoundingClientRect().toJSON(),
        fontSize: style.fontSize,
        lineHeight: style.lineHeight,
        color: style.color,
        background: style.backgroundColor,
        border: style.border,
        padding: style.padding,
        minHeight: style.minHeight,
      }]
    }))
  }, rootSelector === ".studio-start")
  const outputDir = resolve(process.env.MORROW_PHASE4_ARTIFACT_DIR ?? "artifacts/phase-4")
  mkdirSync(outputDir, { recursive: true })
  writeFileSync(resolve(outputDir, `${name}-morrow.png`), output)
  writeFileSync(resolve(outputDir, `${name}-measurements.json`), JSON.stringify({ viewport, measured: measurements }, null, 2))

  const source = readFileSync(resolve("artifacts/references/stitch", sourceRelativePath))
  const dataUrl = `data:image/png;base64,${source.toString("base64")}`
  const appUrl = `data:image/png;base64,${output.toString("base64")}`
  const comparisonPage = await page.context().newPage()
  await comparisonPage.setViewportSize({ width: viewport.width * 2, height: viewport.height + 32 })
  await comparisonPage.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
    *{box-sizing:border-box}html,body{margin:0;background:#fff;font:12px Arial,sans-serif}
    main{display:grid;grid-template-columns:${viewport.width}px ${viewport.width}px;grid-template-rows:32px ${viewport.height}px}
    header{display:flex;align-items:center;padding:0 12px;border-bottom:1px solid #ddd;color:#121316}
    img{display:block;width:${viewport.width}px;height:${viewport.height}px;object-fit:fill}
  </style></head><body><main><header>Selected original Stitch source</header><header>Morrow app output</header><img alt="Original Stitch PNG" src="${dataUrl}"><img alt="Morrow app screenshot" src="${appUrl}"></main></body></html>`, { waitUntil: "domcontentloaded" })
  await comparisonPage.locator("img").evaluateAll((images) => Promise.all(images.map((image) => (image as HTMLImageElement).decode())))
  await comparisonPage.screenshot({ path: resolve(outputDir, `${name}-comparison.png`) })
  await comparisonPage.close()
}

async function captureDiscuss(page: Page, name: string) {
  const viewport = page.viewportSize()!
  await page.evaluate(() => document.fonts.ready)
  const outputDir = resolve(process.env.MORROW_PHASE4_ARTIFACT_DIR ?? "artifacts/phase-4")
  mkdirSync(outputDir, { recursive: true })
  writeFileSync(resolve(outputDir, `${name}.png`), await page.screenshot({ animations: "disabled" }))
  const measurements = await page.evaluate(() => {
    const selectors = [".studio-editor-composition", ".studio-editor-main", ".studio-discuss-dock", ".studio-discuss-dock-header", ".studio-discuss-content", ".studio-discuss-thread", ".studio-discuss-invitation", ".studio-discuss-composer", ".studio-discuss-suggestions"]
    return Object.fromEntries(selectors.map((selector) => {
      const node = document.querySelector(selector)
      if (!node) return [selector, null]
      const style = getComputedStyle(node)
      return [selector, { bounds: node.getBoundingClientRect().toJSON(), display: style.display, overflowY: style.overflowY, minHeight: style.minHeight, background: style.backgroundColor, border: style.border, padding: style.padding }]
    }))
  })
  writeFileSync(resolve(outputDir, `${name}-measurements.json`), JSON.stringify({ viewport, measured: measurements }, null, 2))
}

async function injectPopulatedDiscussFixture(page: Page, selector: string) {
  await page.locator(selector).evaluate((root) => {
    const composer = root.querySelector(".studio-discuss-composer")?.cloneNode(true)
    if (composer instanceof HTMLElement) composer.classList.add("md:m-3")
    const thread = document.createElement("div")
    thread.className = "studio-discuss-thread min-w-0 min-h-0 flex-1 overflow-y-auto overscroll-contain"
    thread.setAttribute("aria-label", "Synthetic populated conversation fixture")
    const messages = document.createElement("div")
    messages.className = "studio-discuss-messages grid content-start gap-5 p-5"
    const entries = [
      { role: "user", text: "Can you make the opening more direct? It takes a while to reach the point." },
      { role: "assistant", text: "A clearer opening could lead with the contrast:", proposal: "Clarity is harder to measure than speed, but it changes what we notice before we begin." },
      ...Array.from({ length: 20 }, (_, index) => ({ role: index % 2 ? "assistant" : "user", text: `Fixture message ${index + 1}. A longer example checks independent thread scrolling and message wrapping at this viewport.` })),
    ]
    for (const [index, entry] of entries.entries()) {
      const article = document.createElement("article")
      article.className = `studio-discuss-message studio-discuss-message--${entry.role}`
      article.dataset.fixtureId = `isolated-${index}`
      const text = document.createElement("p")
      text.textContent = entry.text
      article.append(text)
      if ("proposal" in entry && entry.proposal) {
        const proposal = document.createElement("section")
        proposal.className = "studio-discuss-proposal"
        proposal.setAttribute("aria-label", "Suggested edit, not in your draft")
        const label = document.createElement("p")
        label.className = "studio-discuss-proposal-label"
        label.textContent = "Suggested edit · Not in your draft"
        const proposedText = document.createElement("p")
        proposedText.textContent = entry.proposal
        proposal.append(label, proposedText)
        article.append(proposal)
      }
      messages.append(article)
    }
    thread.append(messages)
    root.replaceChildren(thread, ...(composer ? [composer] : []))
    root.setAttribute("data-conversation-state", "populated")
  })
}

test.beforeEach(async ({ page }) => {
  await seed(page)
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
})

test("Studio uses viewport-sized desktop Discuss at desktop and tablet widths", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1024 })
  await page.goto("/studio?contentId=legacy-draft")
  await waitForEditor(page)

  const dock = page.getByRole("complementary", { name: "Discuss" })
  const writeArea = page.getByRole("textbox", { name: "Draft content" })
  const prompt = page.getByRole("textbox", { name: "Message" }).first()
  const toggle = page.getByRole("button", { name: "Discuss", exact: true })

  for (const width of [1280, 1310, 1440]) {
    await page.setViewportSize({ width, height: 1024 })
    await expect(dock).toBeVisible()
    await expect(writeArea).toBeVisible()
    await expect(page.locator(".studio-editor-view-tabs")).toBeHidden()
    await expect(toggle).toBeVisible()
    const geometry = await page.evaluate(() => {
      const dockNode = document.querySelector<HTMLElement>(".studio-discuss-dock")!
      const composition = document.querySelector<HTMLElement>(".studio-editor-composition")!
      const actions = document.querySelector<HTMLElement>(".studio-editor-actions")!
      const actionChildren = Array.from(actions.children, (child) => child.getBoundingClientRect())
      return {
        dockWidth: dockNode.getBoundingClientRect().width,
        dockHeight: dockNode.getBoundingClientRect().height,
        dockRight: dockNode.getBoundingClientRect().right,
        compositionRight: composition.getBoundingClientRect().right,
        actionsRight: Math.max(...actionChildren.map((bounds) => bounds.right)),
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        documentWidth: document.documentElement.scrollWidth,
      }
    })
    expect(geometry.dockRight).toBeCloseTo(geometry.compositionRight, 0)
    expect(geometry.dockHeight).toBe(geometry.viewportHeight)
    expect(geometry.actionsRight).toBeLessThanOrEqual(geometry.dockRight - geometry.dockWidth)
    expect(geometry.documentWidth).toBeLessThanOrEqual(geometry.viewportWidth)
    if (width === 1280) {
      expect(geometry.dockWidth).toBe(360)
    }
    await captureDiscuss(page, `studio-discuss-empty-open-${width}`)
  }

  await page.setViewportSize({ width: 1280, height: 1024 })
  const draftText = await writeArea.inputValue()
  const longPrompt = "Please help me consider whether this opening is clear and how its central contrast could be made more direct. ".repeat(5)
  await prompt.fill(longPrompt)
  await expect(prompt).toBeVisible()
  await page.getByRole("button", { name: "Close Discuss panel" }).click()
  await expect(dock).toBeHidden()
  await expect(writeArea).toHaveValue(draftText)
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  await capture(page, "studio-discuss-empty-desktop-closed-comparison", "source-a/reference-export/studio_desktop_discuss_closed/screen.png")

  await toggle.click()
  await expect(dock).toBeVisible()
  await expect(prompt).toHaveValue(longPrompt)
  await expect(writeArea).toHaveValue(draftText)
  await captureDiscuss(page, "studio-discuss-empty-reopened-1280")

  const saveButton = page.getByRole("button", { name: "Save changes" })
  const closeButton = page.getByRole("button", { name: "Close Discuss panel" })
  await saveButton.focus()
  await page.keyboard.press("Tab")
  await expect(toggle).toBeFocused()
  await expect.poll(() => toggle.evaluate((node) => node.matches(":focus-visible"))).toBe(true)
  await page.keyboard.press("Space")
  await expect(dock).toBeHidden()
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  await expect(writeArea).toHaveValue(draftText)
  await page.emulateMedia({ reducedMotion: "reduce" })
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true)
  await expect(toggle).toHaveCSS("transition-property", "none")

  await toggle.click()
  await expect(dock).toBeVisible()
  await closeButton.focus()
  await page.keyboard.press("Enter")
  await expect(dock).toBeHidden()
  await toggle.click()
  await expect(dock).toBeVisible()
  await toggle.click()
  await expect(dock).toBeHidden()
  await capture(page, "studio-discuss-empty-desktop-closed-by-toggle", "source-a/reference-export/studio_desktop_discuss_closed/screen.png")
  await toggle.click()
  await expect(dock).toBeVisible()
  await page.setViewportSize({ width: 1024, height: 900 })
  await expect(dock).toBeVisible()
  await expect(writeArea).toBeVisible()
  await expect(page.locator(".studio-editor-view-tabs")).toBeHidden()
  await expect(page.locator(".workspace-shell > .app-sidebar")).toHaveCSS("width", "72px")
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.setViewportSize({ width: 768, height: 900 })
  await expect(dock).toBeVisible()
  await expect(writeArea).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await captureDiscuss(page, "studio-discuss-tablet-768")

  await page.setViewportSize({ width: 390, height: 903 })
  await page.goto("/studio?contentId=legacy-draft")
  await waitForEditor(page)
  await expect(dock).toBeHidden()
  await expect(page.getByRole("tab", { name: "Write" })).toBeVisible()
  await expect(page.getByRole("tab", { name: /Discuss/ })).toBeVisible()
  await captureDiscuss(page, "studio-editor-write-mobile")
  await page.getByRole("tab", { name: /Discuss/ }).click()
  await expect(page.getByRole("heading", { name: "What would you like to work on?" })).toBeVisible()
  const mobilePrompt = page.getByRole("textbox", { name: "Message" }).last()
  await expect(mobilePrompt).toBeVisible()
  await expect(page.getByRole("textbox", { name: "Draft content" })).toBeHidden()
  const mobileThread = page.locator(".studio-editor-view-panel[data-state='active'] .studio-discuss-thread")
  await mobilePrompt.fill("Please help me think through this draft while the mobile keyboard is open.")
  await page.setViewportSize({ width: 390, height: 520 })
  expect(await mobileThread.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true)
  await mobilePrompt.scrollIntoViewIfNeeded()
  await expect(mobilePrompt).toBeVisible()
  await page.setViewportSize({ width: 390, height: 903 })
  await mobilePrompt.fill("")
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await captureDiscuss(page, "studio-discuss-empty-mobile")
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test("Studio populated Discuss fixtures retain the Stitch conversation hierarchy", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1024 })
  await page.goto("/studio?contentId=legacy-draft")
  await waitForEditor(page)
  await injectPopulatedDiscussFixture(page, ".studio-discuss-dock .studio-discuss-content")
  await expect(page.locator(".studio-discuss-thread[aria-label='Synthetic populated conversation fixture']")).toBeVisible()
  await expect(page.getByRole("region", { name: "Suggested edit, not in your draft" })).toBeVisible()
  const contentClasses = (await page.locator(".studio-discuss-dock .studio-discuss-content").getAttribute("class"))!.split(/\s+/)
  expect(contentClasses.some((className) => className.endsWith("_content"))).toBe(true)
  const moduleStyles = await page.locator(".studio-discuss-dock .studio-discuss-message--user").first().evaluate((message) => {
    const proposal = document.querySelector(".studio-discuss-proposal")!
    return {
      messageDisplay: getComputedStyle(message).display,
      messageGap: getComputedStyle(message).rowGap,
      proposalBorderStyle: getComputedStyle(proposal).borderTopStyle,
    }
  })
  expect(moduleStyles).toEqual({ messageDisplay: "grid", messageGap: "12px", proposalBorderStyle: "dashed" })
  const desktopThread = page.locator(".studio-discuss-dock .studio-discuss-thread")
  const desktopScroll = await desktopThread.evaluate((node) => ({ scrollHeight: node.scrollHeight, clientHeight: node.clientHeight }))
  expect(desktopScroll.scrollHeight).toBeGreaterThan(desktopScroll.clientHeight)
  const desktopComposer = await page.locator(".studio-discuss-dock .studio-discuss-composer").boundingBox()
  const desktopDock = await page.locator(".studio-discuss-dock").boundingBox()
  expect(desktopComposer).not.toBeNull()
  expect(desktopDock).not.toBeNull()
  expect(desktopComposer!.y + desktopComposer!.height).toBeLessThanOrEqual(desktopDock!.y + desktopDock!.height)
  await capture(page, "studio-discuss-populated-desktop-comparison", "source-b/reference-export/studio_desktop_canonical/screen.png")

  await page.setViewportSize({ width: 390, height: 903 })
  await page.goto("/studio?contentId=legacy-draft")
  await waitForEditor(page)
  await page.getByRole("tab", { name: /Discuss/ }).click()
  await injectPopulatedDiscussFixture(page, ".studio-editor-view-panel[data-state='active'] .studio-discuss-content")
  await expect(page.locator(".studio-discuss-thread[aria-label='Synthetic populated conversation fixture']")).toBeVisible()
  await expect(page.getByRole("region", { name: "Suggested edit, not in your draft" })).toBeVisible()
  const mobilePopulatedThread = page.locator(".studio-editor-view-panel[data-state='active'] .studio-discuss-thread[aria-label='Synthetic populated conversation fixture']")
  expect(await mobilePopulatedThread.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true)
  await mobilePopulatedThread.evaluate((node) => { node.scrollTop = node.scrollHeight })
  const mobileComposer = await page.locator(".studio-editor-view-panel[data-state='active'] .studio-discuss-composer").boundingBox()
  const mobilePanel = await page.locator(".studio-editor-view-panel[data-state='active']").boundingBox()
  expect(mobileComposer).not.toBeNull()
  expect(mobilePanel).not.toBeNull()
  expect(mobileComposer!.y + mobileComposer!.height).toBeLessThanOrEqual(mobilePanel!.y + mobilePanel!.height)
  await mobilePopulatedThread.evaluate((node) => { node.scrollTop = 0 })
  await capture(page, "studio-discuss-populated-mobile-comparison", "source-a/reference-export/studio_mobile_discuss/screen.png")
})

test("Studio writing field focus and long text keep the editor scaffold stable", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1024 })
  await page.goto("/studio?contentId=legacy-draft")
  await waitForEditor(page)

  const longBody = Array.from({ length: 18 }, (_, index) =>
    `Paragraph ${index + 1}: The writing surface should keep long-form text readable and editable as the viewport changes. This synthetic paragraph checks wrapping, internal scrolling, and the surrounding editor proportions without changing persistence.`
  ).join("\n\n")
  const body = page.getByRole("textbox", { name: "Draft content" })
  const card = page.locator(".studio-writing-card")
  await body.fill(longBody)
  await body.click()
  await expect(body).toHaveValue(longBody)
  await expect(card).toHaveCSS("outline-style", "none")
  await capture(page, "studio-writing-long-focus-desktop", "source-b/reference-export/studio_desktop_canonical/screen.png")

  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole("tab", { name: /Write/ }).click()
  await body.click()
  await expect(body).toHaveValue(longBody)
  await expect(card).toHaveCSS("outline-style", "none")
  await capture(page, "studio-writing-long-focus-mobile", "source-a/reference-export/studio_mobile_discuss/screen.png")
})

test("Studio opens its reference-based start page and resumes only legacy Studio drafts", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1024 })
  await page.goto("/")
  const studioNavLink = page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "Studio" })
  await expect(studioNavLink).toHaveAttribute("href", "/studio")
  await studioNavLink.click()
  await expect(page).toHaveURL(/\/studio$/)
  await expect(page.getByRole("heading", { name: "Make room for your next draft." })).toBeVisible()
  await expect(page.getByRole("link", { name: "Start writing" })).toHaveAttribute("href", "/studio/new")
  await expect(page.getByRole("link", { name: /Speed vs clarity/ })).toHaveAttribute("href", "/studio?contentId=legacy-draft")
  await expect(page.getByRole("link", { name: /Workspace draft/ })).toHaveCount(0)

  await page.evaluate((draft) => {
    localStorage.setItem("morrow:content", JSON.stringify([
      { ...draft, id: "published-record", title: "A published piece", status: "published", updatedAt: "2026-01-03T03:04:05.000Z" },
      draft,
    ]))
  }, legacyDraft)
  await page.reload()
  await expect(page.getByRole("link", { name: /Speed vs clarity/ })).toBeVisible()
  await expect(page.getByRole("link", { name: /A published piece/ })).toHaveCount(0)
  await capture(page, "studio-start-desktop", "source-b/reference-export/studio_desktop_start_refined/screen.png", ".studio-start")

  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await expect(page.locator(".mobile-top-bar")).toBeHidden()
  await expect(page.getByRole("navigation", { name: "Primary destinations" })).toBeVisible()
  await expect(page.getByRole("link", { name: "From an idea" })).toBeVisible()
  await expect(page.getByText("AI discussion isn’t available yet.")).toBeVisible()
  await capture(page, "studio-start-mobile", "source-a/reference-export/studio_mobile_start/screen.png", ".studio-start")

  await page.getByRole("link", { name: "Start writing" }).click()
  await expect(page).toHaveURL(/\/studio\/new$/)
  await waitForEditor(page)
  await expect(page.locator(".mobile-top-bar")).toBeHidden()
  await expect(page.getByRole("navigation", { name: "Primary destinations" })).toHaveCount(0)
  await expect(page.getByRole("tab", { name: "Write" })).toHaveAttribute("aria-selected", "true")
  await expect(page.getByRole("textbox", { name: "Draft title" })).toHaveValue("")
  await page.goto("/studio?contentId=legacy-draft")
  await waitForEditor(page)
  await expect(page.getByRole("textbox", { name: "Draft title" })).toHaveValue("Speed vs clarity")
  await page.getByRole("tab", { name: /Discuss/ }).click()
  await expect(page.getByRole("heading", { name: "What would you like to work on?" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Strengthen the opening" })).toBeVisible()
  await page.keyboard.press("ArrowLeft")
  await expect(page.getByRole("tab", { name: "Write" })).toHaveAttribute("aria-selected", "true")
  await expect(page.getByRole("textbox", { name: "Draft content" })).toHaveValue(/Most tools are built to help you finish faster/)
  await page.keyboard.press("ArrowRight")
  await expect(page.getByRole("tab", { name: /Discuss/ })).toHaveAttribute("aria-selected", "true")
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await captureDiscuss(page, "studio-discuss-empty-mobile")

  await page.setViewportSize({ width: 1600, height: 1024 })
  await page.goto("/studio?contentId=legacy-draft")
  await waitForEditor(page)
  await expect(page.getByRole("textbox", { name: "Draft title" })).toHaveValue("Speed vs clarity")
  const discussDock = page.getByRole("complementary", { name: "Discuss" })
  await expect(discussDock).toBeVisible()
  await expect(discussDock.getByRole("heading", { name: "What would you like to work on?" })).toBeVisible()
  await captureDiscuss(page, "studio-discuss-empty-desktop")
  await page.getByRole("button", { name: "Close Discuss panel" }).click()
  await expect(discussDock).toBeHidden()
  await page.getByRole("button", { name: /Discuss/ }).click()
  await expect(discussDock).toBeVisible()
})

test("legacy blank draft from Home keeps its store and saves full text", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1024 })
  await page.goto("/")
  await page.getByRole("link", { name: "Start a blank draft" }).click()
  await waitForEditor(page)
  await expect(page.getByRole("textbox", { name: "Draft title" })).toBeVisible()
  const breadcrumb = page.getByRole("navigation", { name: "Draft location" })
  await expect(breadcrumb.locator("li:last-child > span")).toHaveAttribute("aria-current", "page")
  await expect(breadcrumb.locator("li:last-child > svg")).toBeVisible()
  const titleInput = page.getByRole("textbox", { name: "Draft title" })
  const initialTitleWidth = (await titleInput.boundingBox())?.width ?? 0
  await titleInput.fill("Short")
  const shortTitleWidth = (await titleInput.boundingBox())?.width ?? 0
  expect(shortTitleWidth).toBeLessThan(initialTitleWidth)
  await titleInput.focus()
  await page.keyboard.press("Tab")
  await page.keyboard.press("Shift+Tab")
  await expect.poll(() => titleInput.evaluate((node) => node.matches(":focus-visible"))).toBe(true)
  const focusWidth = (await titleInput.boundingBox())?.width ?? 0
  const focusHeight = (await titleInput.boundingBox())?.height ?? 0
  expect(focusWidth).toBeLessThan(220)
  expect(focusHeight).toBeLessThanOrEqual(30)
  const focusEvidenceDir = resolve(process.env.MORROW_PHASE4_ARTIFACT_DIR ?? "artifacts/phase-4")
  mkdirSync(focusEvidenceDir, { recursive: true })
  await page.screenshot({ path: resolve(focusEvidenceDir, "studio-title-keyboard-focus.png"), animations: "disabled" })
  await page.getByRole("textbox", { name: "Draft title" }).fill("")
  const platformTabs = page.getByRole("group", { name: "Platform" })
  await expect(platformTabs).toBeVisible()
  await expect(page.locator(".studio-platform-control-mobile")).toBeHidden()
  await expect(platformTabs.getByRole("button", { name: "No platform" })).toHaveAttribute("aria-pressed", "true")
  const desktopCard = await page.locator(".studio-writing-card").boundingBox()
  expect(desktopCard?.width).toBeLessThanOrEqual(762)
  expect(desktopCard?.height).toBeGreaterThanOrEqual(360)
  expect(await page.getByRole("textbox", { name: "Draft title" }).evaluate((node) => getComputedStyle(node).fontSize)).toBe("13px")
  expect(await page.getByRole("textbox", { name: "Draft content" }).evaluate((node) => getComputedStyle(node).borderTopWidth)).toBe("0px")
  await capture(page, "studio-blank-desktop", "source-b/reference-export/studio_desktop_blank_draft/screen.png")

  await page.getByRole("textbox", { name: "Draft content" }).fill(longDraft)
  await platformTabs.getByRole("button", { name: "X" }).click()
  await page.getByRole("button", { name: "Save draft" }).click()
  await expect(page).toHaveURL(/\/studio\?contentId=/)
  const legacy = JSON.parse((await stored(page, "morrow:content"))!)
  const created = legacy[0]
  expect(created.body).toBe(longDraft)
  expect(created.platform).toBe("x")
  expect(created.sourceIdeaId).toBeNull()
  expect(created.status).toBe("draft")
  expect(JSON.parse((await stored(page, "morrow.workspace.v1"))!).content).toEqual([workspaceDraft])
})

test("unconfigured Supabase keeps local draft saving available and reports no cloud integration", async ({ page }) => {
  await page.goto("/settings")
  await expect(page.getByRole("heading", { name: "Supabase not configured" })).toBeVisible()
  await expect(page.getByText(/Authentication and cloud saving are unavailable/)).toBeVisible()
  await expect(page.getByText(/save on this device/)).toBeVisible()

  await page.goto("/studio/new")
  await waitForEditor(page)
  await page.getByRole("textbox", { name: "Draft title" }).fill("Local-only draft")
  await page.getByRole("textbox", { name: "Draft content" }).fill("This remains available without Supabase configuration.")
  await page.getByRole("button", { name: "Save draft" }).click()
  await expect(page).toHaveURL(/\/studio\?contentId=/)

  const legacyContent = JSON.parse((await stored(page, "morrow:content"))!)
  expect(legacyContent.some((item: { title: string; body: string }) =>
    item.title === "Local-only draft" && item.body === "This remains available without Supabase configuration.",
  )).toBe(true)
  expect(JSON.parse((await stored(page, "morrow.workspace.v1"))!).content).toEqual([workspaceDraft])
})

test("legacy idea entry seeds, retries a failed save and reopens the same record", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/ideas/idea-legacy")
  expect(await page.locator(".idea-text-field").evaluate((node) => getComputedStyle(node).borderTopWidth)).toBe("0px")
  await page.getByRole("link", { name: "New draft from this idea" }).click()
  await waitForEditor(page)
  await expect(page.getByRole("textbox", { name: "Draft title" })).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Draft location" }).locator("li:last-child > svg")).toBeHidden()
  await expect(page.getByRole("textbox", { name: "Draft content" })).toHaveValue(legacyIdea.text)
  await capture(page, "studio-idea-seeded-mobile", "source-b/reference-export/studio_mobile_write/screen.png")
  await page.getByRole("textbox", { name: "Draft title" }).fill("An idea in progress")
  await page.getByRole("textbox", { name: "Draft content" }).fill(longDraft)
  await blockOneWrite(page, "morrow:content")
  await page.getByRole("button", { name: "Save draft" }).click()
  await expect(page.locator(".studio-editor-save-status[role='alert']")).toContainText(/Could not save|storage/i)
  await expect(page.getByRole("textbox", { name: "Draft content" })).toHaveValue(longDraft)
  await capture(page, "studio-save-failure-mobile", "source-b/reference-export/studio_mobile_write/screen.png")
  await page.getByRole("button", { name: "Retry save" }).click()
  await expect(page).toHaveURL(/\/studio\?contentId=/)
  const saved = JSON.parse((await stored(page, "morrow:content"))!).find((item: { title: string }) => item.title === "An idea in progress")
  expect(saved.body).toBe(longDraft)
  expect(saved.sourceIdeaId).toBe(legacyIdea.id)
  await page.goto(`/studio?contentId=${saved.id}`)
  await waitForEditor(page)
  await expect(page.getByRole("textbox", { name: "Draft content" })).toHaveValue(longDraft)
  expect(JSON.parse((await stored(page, "morrow:ideas"))!)[0]).toEqual(legacyIdea)
})

test("workspace blank draft stays in the workspace store", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1024 })
  await page.goto("/content/new")
  await waitForEditor(page)
  await expect(page.getByRole("textbox", { name: "Draft content" })).toHaveValue("")
  await capture(page, "studio-workspace-blank-desktop", "source-b/reference-export/studio_desktop_blank_draft/screen.png")
  await page.getByRole("textbox", { name: "Draft title" }).fill("Workspace blank")
  await page.getByRole("textbox", { name: "Draft content" }).fill(longDraft)
  await page.getByRole("button", { name: "Create draft" }).click()
  const snapshot = JSON.parse((await stored(page, "morrow.workspace.v1"))!)
  const created = snapshot.content.find((item: { title: string }) => item.title === "Workspace blank")
  expect(created.body).toBe(longDraft)
  expect(created.sourceIdeaId).toBeNull()
  await expect(page).toHaveURL(new RegExp(`/content/${created.id}$`))
  expect(JSON.parse((await stored(page, "morrow:content"))!)).toEqual([legacyDraft])
})

test("workspace editor seeds from its own store and preserves failed-save recovery", async ({ page }) => {
  await page.setViewportSize({ width: 353, height: 800 })
  await page.goto("/content/new?from=idea-workspace")
  await waitForEditor(page)
  await expect(page.locator(".mobile-top-bar")).toBeHidden()
  const platformSelect = page.getByRole("combobox", { name: "Platform" })
  await expect(platformSelect).toBeVisible()
  await expect(platformSelect).toContainText("No platform")
  await expect(page.locator(".studio-platform-control-desktop")).toBeHidden()
  const draftBody = page.getByRole("textbox", { name: "Draft content" })
  await expect(draftBody).toHaveValue(workspaceIdea.body)
  expect(await draftBody.evaluate((node) => getComputedStyle(node).borderTopWidth)).toBe("0px")
  const writingCard = page.locator(".studio-writing-card")
  const restingCardBorder = await writingCard.evaluate((node) => getComputedStyle(node).borderTopColor)
  await draftBody.focus()
  expect(await writingCard.evaluate((node) => getComputedStyle(node).borderTopColor)).toBe(restingCardBorder)
  expect(await writingCard.evaluate((node) => getComputedStyle(node).outlineStyle)).toBe("none")
  await platformSelect.focus()
  await expect.poll(() => platformSelect.evaluate((node) => node.matches(":focus-visible"))).toBe(true)
  expect(await platformSelect.evaluate((node) => getComputedStyle(node).outlineWidth)).toBe("2px")
  await page.keyboard.press("ArrowDown")
  await expect(page.getByRole("listbox")).toBeVisible()
  const whatsappOption = page.getByRole("option", { name: "WhatsApp Status" })
  await page.keyboard.press("w")
  await expect(whatsappOption).toHaveAttribute("data-highlighted", "")
  await page.keyboard.press("Enter")
  const visiblePlatformValue = platformSelect.locator(".morrow-uia-select-value")
  await expect(visiblePlatformValue).toHaveText("WhatsApp Status")
  await page.getByRole("textbox", { name: "Draft title" }).fill("Workspace draft")
  await page.getByRole("textbox", { name: "Draft content" }).fill(longDraft)
  expect(await page.evaluate(() => document.documentElement.scrollWidth === document.documentElement.clientWidth)).toBe(true)
  await page.getByRole("button", { name: "Create draft" }).click()
  let workspace = JSON.parse((await stored(page, "morrow.workspace.v1"))!)
  const created = workspace.content.find((item: { title: string }) => item.title === "Workspace draft")
  const id = created?.id
  expect(id).toBeTruthy()
  await expect(page).toHaveURL(new RegExp(`/content/${id}$`))
  const settledUrl = new URL(page.url())
  expect(settledUrl.pathname).toBe(`/content/${id}`)
  expect(created.body).toBe(longDraft)
  expect(created.platform).toBe("whatsapp")
  expect(created.sourceIdeaId).toBe(workspaceIdea.id)
  await expect(page.getByRole("combobox", { name: "Platform" })).toContainText("WhatsApp Status")
  await capture(page, "studio-existing-mobile", "source-a/reference-export/studio_mobile_write_after_accept/screen.png")
  await page.setViewportSize({ width: 1280, height: 1024 })
  await capture(page, "studio-workspace-existing-desktop", "source-b/reference-export/studio_desktop_canonical/screen.png")
  await page.setViewportSize({ width: 390, height: 844 })

  await page.getByRole("textbox", { name: "Draft content" }).fill(`${longDraft}\nAn unsaved revision.`)
  await blockOneWrite(page, "morrow.workspace.v1")
  await page.getByRole("button", { name: "Save changes" }).click()
  await expect(page.locator(".studio-editor-save-status[role='alert']")).toContainText(/Could not save/i)
  await expect(page.getByRole("textbox", { name: "Draft content" })).toHaveValue(`${longDraft}\nAn unsaved revision.`)
  await page.getByRole("button", { name: "Retry save" }).click()
  await expect(page.getByRole("button", { name: "Save changes" })).toBeDisabled()
  workspace = JSON.parse((await stored(page, "morrow.workspace.v1"))!)
  const updated = workspace.content.find((item: { id: string }) => item.id === id)
  expect(updated.createdAt).toBe(created.createdAt)
  expect(updated.updatedAt).not.toBe(created.updatedAt)
  expect(updated.sourceIdeaId).toBe(workspaceIdea.id)
  expect(JSON.parse((await stored(page, "morrow:content"))!)).toEqual([legacyDraft])
})

test("existing legacy draft can be reopened and updated without changing creation metadata", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1024 })
  await page.goto("/content")
  await page.getByRole("link", { name: /Speed vs clarity/ }).click()
  await expect(page).toHaveURL(/\/studio\?contentId=legacy-draft/)
  await waitForEditor(page)
  await expect(page.getByRole("textbox", { name: "Draft title" })).toHaveValue(legacyDraft.title)
  await capture(page, "studio-existing-desktop", "source-b/reference-export/studio_desktop_canonical/screen.png")
  await page.getByRole("textbox", { name: "Draft content" }).fill(longDraft)
  await page.getByRole("button", { name: "Save changes" }).click()
  const after = JSON.parse((await stored(page, "morrow:content"))!).find((item: { id: string }) => item.id === legacyDraft.id)
  expect(after.createdAt).toBe(stamp)
  expect(after.updatedAt).not.toBe(stamp)
  expect(after.sourceIdeaId).toBe(legacyDraft.sourceIdeaId)
  expect(after.retainedMetadata).toEqual(legacyDraft.retainedMetadata)
})

test("missing source relationships remain distinct and drafts stay editable", async ({ page }) => {
  await page.goto("/studio?sourceIdeaId=missing-legacy")
  await expect(page.getByRole("heading", { name: "Couldn’t load your writing" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible()

  await page.goto("/content/new?from=missing-workspace")
  await expect(page.getByRole("heading", { name: "Source idea not found" })).toBeVisible()
  await page.getByRole("link", { name: "Start a blank draft" }).click()
  await waitForEditor(page)

  await page.evaluate(() => {
    const key = "morrow.workspace.v1"
    const snapshot = JSON.parse(localStorage.getItem(key)!)
    snapshot.ideas = []
    localStorage.setItem(key, JSON.stringify(snapshot))
  })
  await page.goto("/content/workspace-draft")
  await waitForEditor(page)
  await expect(page.locator(".studio-source-unavailable")).toBeVisible()
  await expect(page.getByRole("textbox", { name: "Draft content" })).toBeEditable()
  expect(JSON.parse((await stored(page, "morrow.workspace.v1"))!).content[0].sourceIdeaId).toBe(workspaceDraft.sourceIdeaId)
})
