# Phase 4 report: Studio writing surfaces

**Evidence cleanup (2026-11-27):** Generated app screenshots and comparison images were deleted per request. Original Stitch PNG/HTML sources under `artifacts/references/stitch/` remain the design targets. Screenshot labels below identify removed verification output; browser tests can regenerate local captures.

**Visual correction (2026-11-28, branch `studio-editor-correction`):** The Studio writing surface is 47.5rem (760px), matching the Ideas and Library content column. Its title uses the shared 13px UIArc breadcrumb with the default chevron and muted-parent/current-page hierarchy. The editable current breadcrumb item fits its text and keeps its keyboard focus ring. Idea detail and both editor families use borderless writing fields; focusing the writing area does not add a colored border or outline to its enclosing card, matching Home’s unchanged composer treatment. Other controls retain their focus indicators. The workspace editor also hides the shared mobile top bar. Platform selection uses the approved UIArc Segmented Control on desktop and the free UIArc Select on mobile. The Select’s official TSX and CSS source was retrieved from the authenticated registry and reviewed; its dependencies are Radix Select, Motion and Lucide. Only the already-approved `@radix-ui/react-select` was added. Because this repo treats CSS Module files as global stylesheets and their imported class map is undefined, the Select’s official behavior was retained with Morrow-prefixed global classes and scoped semantic token aliases. Mobile keyboard selection and reduced-motion styling remain supported. All controls map “No platform” to the current empty/null value; stored platform values and records are unchanged. This correction is implemented and returned for visual review.

**Draft location and deletion contract:** The legacy `/studio` editor saves new work to `morrow:content` only after a successful Save; reopening its `contentId` URL, the `/content` Library, and the Studio Resume card (latest legacy draft only) return to that record. Its editor currently has no Delete draft control, although the legacy store has a delete operation. Workspace drafts are separate records in `morrow.workspace.v1`; after save they open at `/content/[id]`, whose editor has a Delete draft action. The `/content` collection and Studio Resume still read only legacy records, so workspace drafts are not listed in a unified collection; idea-linked drafts can also be reopened from their source idea detail while that relationship remains available. A blank writing session is not stored until Save. An idea-seeded draft is a distinct content record with an optional `sourceIdeaId`; it does not edit or replace the source idea. No deletion UI or store reconciliation was added by this correction.

**Correction verification (2026-11-28):** Production build and TypeScript passed; the maintained Node suite passed 34/34; focused lint passed; the installed-Edge Phase 4 suite passed 7/7. Browser checks cover both platform controls, mobile Select keyboard focus and selection, original store values, save/retry, breadcrumb hierarchy, title sizing, borderless writing fields, unchanged writing-card border on focus, and responsive routes. Final comparison captures were generated outside the repository under the OS temporary directory; original Stitch files remain the targets. Visual review remains pending.

**Focused follow-up (2026-11-28):** Removed the Studio card’s lime border/outline when its textarea receives focus, matching the approved Home focus appearance. The production build passed and the affected installed-Edge test passed 1/1; it asserts the card border color remains unchanged and the card has no outline while the writing field is focused. The earlier 7/7 suite predates this narrow focus-style change.

**Visual follow-up (2026-11-28):** The Studio breadcrumb title input now uses a content-proportionate height (28px desktop, 32px mobile) while keeping its focus indicator. Idea detail’s textarea no longer gets a green border or outline on focus, matching Home and Studio. The sidebar New idea action now focuses Home’s inline composer on `/` and opens the shared capture dialog on other routes. Regression assertions cover the title height, Idea editor’s focused computed styles, and Home’s route-aware entry behavior.

**Visual follow-up verification:** Production build passed. The affected Phase 3 Edge checks passed **2/2** (Idea focus styles and Home sidebar capture behavior); the affected Phase 4 Edge checks passed **2/2** (breadcrumb height and Studio editor behavior). `git diff --check` passed. Test-generated Phase 3 screenshots and result files were removed after verification. No visual acceptance is claimed.

**Status:** The editor-only implementation and the subsequent Studio start/resume correction are implemented and presented for visual review. Visual acceptance is pending; this report does not mark the screens accepted.

## What changed

Both editor families share the `WritingSurface` presentation while keeping loading, source resolution, feature state and mutations in their existing controllers. `/studio` now opens the reference-based Studio start/resume screen; `/studio/new` opens the legacy blank editor. Existing `/studio?contentId=…` and `/studio?sourceIdeaId=…` links still open their same editors. Home and legacy Library use `/studio/new` for a blank Studio draft. Ideas and existing draft callers retain their query links. Workspace blank, idea-seeded and reopen flows remain on their existing routes and repository. Routes, IDs, status/platform contracts, timestamps, metadata, retry behavior and source links remain intact. No AI, publishing, authentication or multi-platform-version behavior was added.

The shared surface uses existing Base UI input/textarea/button primitives, the reviewed Arc breadcrumb and Copy button, the existing UIArc Segmented Control on desktop, and UIArc Select on mobile. The Select keeps Radix semantics, keyboard selection, typeahead, reduced-motion behavior and a 44px mobile option target, with styles mapped to Morrow tokens. Platform options retain X, LinkedIn and WhatsApp plus a “No platform” choice mapped to the existing null value; no platform-version or schema behavior changed. Loading uses content-shaped skeletons for both the editor and Studio start page. The writing surface uses a 47.5rem desktop maximum width and a 23rem desktop minimum writing-card height, while keeping the approved 272px mobile card minimum. The start page shows one newest legacy Studio draft for resume and does not combine workspace records. The seed controller uses render-safe state, and the component test runtime models the shared presentation imports and `useId`.

## Reference comparisons

Original Stitch PNGs and HTML remain the targets. The recorded comparisons used matching CSS viewport dimensions. Generated app captures and comparison composites have since been removed; the source PNG/HTML and measurement JSON remain. App captures are verification output, not design targets.

| State and viewport | Original Stitch source | Comparison evidence |
| --- | --- | --- |
| Studio start/resume, 1280×1024 | [`studio_desktop_start_refined` PNG](../../../artifacts/references/stitch/source-b/reference-export/studio_desktop_start_refined/screen.png) · [HTML](../../../artifacts/references/stitch/source-b/reference-export/studio_desktop_start_refined/code.html) | Comparison (generated screenshot removed per request) · app output (generated screenshot removed per request) · [bounds/styles](../../../artifacts/phase-4/studio-start-desktop-measurements.json) |
| Studio start/resume, 390×844 | [`studio_mobile_start` PNG](../../../artifacts/references/stitch/source-a/reference-export/studio_mobile_start/screen.png) · [HTML](../../../artifacts/references/stitch/source-a/reference-export/studio_mobile_start/code.html) | Comparison (generated screenshot removed per request) · app output (generated screenshot removed per request) · [bounds/styles](../../../artifacts/phase-4/studio-start-mobile-measurements.json) |
| Legacy blank draft at `/studio/new`, 1280×1024 | [`studio_desktop_blank_draft` PNG](../../../artifacts/references/stitch/source-b/reference-export/studio_desktop_blank_draft/screen.png) · [HTML](../../../artifacts/references/stitch/source-b/reference-export/studio_desktop_blank_draft/code.html) | Comparison (generated screenshot removed per request) · app output (generated screenshot removed per request) · [bounds/styles](../../../artifacts/phase-4/studio-blank-desktop-measurements.json) |
| Legacy idea-seeded editor, 390×844 | [`studio_mobile_write` PNG](../../../artifacts/references/stitch/source-b/reference-export/studio_mobile_write/screen.png) · [HTML](../../../artifacts/references/stitch/source-b/reference-export/studio_mobile_write/code.html) | Comparison (generated screenshot removed per request) · [bounds/styles](../../../artifacts/phase-4/studio-idea-seeded-mobile-measurements.json) |
| Legacy save failure, 390×844 | Same mobile write source; there is no dedicated mobile failure reference | Comparison (generated screenshot removed per request) · app output (generated screenshot removed per request) |
| Workspace blank draft, 1280×1024 | Same selected desktop blank source | Comparison (generated screenshot removed per request) · [bounds/styles](../../../artifacts/phase-4/studio-workspace-blank-desktop-measurements.json) |
| Workspace idea-seeded/reopened, 390×844 | [`studio_mobile_write_after_accept` PNG](../../../artifacts/references/stitch/source-a/reference-export/studio_mobile_write_after_accept/screen.png) · [HTML](../../../artifacts/references/stitch/source-a/reference-export/studio_mobile_write_after_accept/code.html) | Comparison (generated screenshot removed per request) · app output (generated screenshot removed per request) · [bounds/styles](../../../artifacts/phase-4/studio-existing-mobile-measurements.json) |
| Workspace existing editor, 1280×1024 | [`studio_desktop_canonical` PNG](../../../artifacts/references/stitch/source-b/reference-export/studio_desktop_canonical/screen.png) · [HTML](../../../artifacts/references/stitch/source-b/reference-export/studio_desktop_canonical/code.html) | Comparison (generated screenshot removed per request) · [bounds/styles](../../../artifacts/phase-4/studio-workspace-existing-desktop-measurements.json) |
| Legacy existing editor, 1280×1024 | Same selected canonical desktop source | Comparison (generated screenshot removed per request) · [bounds/styles](../../../artifacts/phase-4/studio-existing-desktop-measurements.json) |

The initial Phase 4 comparison exposed a compressed editor card and, more significantly, the absence of the Studio entrance screen. The follow-up correction now constrains the editor to 760px, matching the Ideas and Library content columns. Breadcrumb parent/current hierarchy follows the reviewed UIArc treatment, the editable title control fits its text, and the writing fields have no visible border while retaining keyboard focus feedback on their enclosing surface. Desktop uses the approved segmented platform control; mobile uses the approved UIArc Select, an intentional control-type difference from the Stitch mobile export. The workspace editor retains its own delete action; the legacy editor does not yet expose deletion. Long text remains in the actual textarea and scrolls independently of the footer.

The new Studio start page measures 928px wide at desktop and stacks at 390px mobile. In the mobile comparison, the “Studio” heading and main hero align closely with the source after removing the extra global top bar. The desktop main-column and Resume card widths align with the selected two-column reference. The real Resume record is synthetic and comes only from `morrow:content`; the workspace store is deliberately not combined. The “Discuss a thought” row remains non-interactive and says AI discussion is unavailable. Its decorative folded-paper and overlapping-message illustrations now follow the selected Stitch source, with semantic mint and peach badge tokens. Remaining differences include explicit helper copy and a trailing arrow for “From an idea,” and a truthful unavailable-AI status note instead of an active Discuss action. These are documented behavior/content exceptions, not claims of pixel identity.

Studio routes omit the inherited mobile top bar to match the selected Studio compositions; the start page keeps the selected mobile bottom navigation, while editor routes hide it for writing focus. The shared editor now applies that top-bar omission to workspace editor routes as well. Morrow retains its approved 24px mobile page inset while the editor export uses about 16px. There is no separate blank mobile editor source; populated mobile is only geometry guidance for the blank state. No dedicated mobile failure source exists, so that screenshot is paired with the normal write screen only as context, not as an error-state match.

The accepted AI exception remains significant: canonical desktop sources have a Discuss dock; mobile has Write/Discuss tabs; the export also implies multiple platform versions. Those editor surfaces remain omitted because there is no configured AI provider or Discuss interaction, and each current record supports one platform. The start page retains the reference's Discuss position only as a non-interactive, clearly unavailable state. No fake responses were added. Editors retain explicit local Save controls, and the existing workspace delete-draft section remains below its writing surface.

Earlier provisional editor scores (91 desktop blank, 90 desktop populated and 88 mobile populated) predate this correction. They remain historical estimates only; this report does not carry them forward as current scores or user acceptance. The updated comparisons and bounds are available for review, and visual acceptance remains pending.

## Verification

- Maintained Node regression suite: **34/34 passed**, including save/retry, later-edits-remain-dirty, storage protections, metadata and store separation.
- Phase 4 Playwright on installed Edge (`msedge`), isolated contexts and synthetic data: **7/7 passed, 0 flaky** after the start-page correction. Coverage includes desktop/mobile Studio start and resume, mobile navigation and blank-editor entry, Home and Ideas entry points, blank and idea-seeded creation in both stores, Library reopen, failed-save recovery, full long text, source-missing behavior, store separation, and `createdAt`/`updatedAt`/source metadata.
- TypeScript: `pnpm.cmd exec tsc --noEmit` passed; production build's TypeScript step passed.
- Focused ESLint on changed editor, helper, route and browser-test files: **0 errors**. It reports two existing hook-dependency warnings in `components/home/home-page.tsx` at lines 147 and 163; this Studio correction did not change those effects.
- `pnpm.cmd build`: passed.
- `git diff --check`: passed; only existing CRLF normalization notices were printed.
- Raw browser run: [results.json](../../../artifacts/phase-4/results.json).

No artificial loading or saving delay was added. No provider/backend call, migration, commit or deployment occurred. The only dependency added for this correction is the previously approved `@radix-ui/react-select`; Motion and Lucide were already installed. The user's loading-state acceptance remains documented in [STABILIZATION-REPORT.md](STABILIZATION-REPORT.md) and is not reopened.

## Changed files in this phase

- `components/studio/writing-surface.tsx`
- `components/arc/breadcrumb/breadcrumb.tsx` (editable current item slot)
- `components/arc/select/select.tsx` (reviewed UIArc source, styled via prefixed global classes)
- `components/studio/studio-page.tsx`
- `components/studio/studio-start-page.tsx`
- `app/globals.css` (Studio start option illustration tokens and sizing)
- `components/content/content-editor.tsx`
- `app/(workspace)/studio/page.tsx`
- `app/(workspace)/studio/new/page.tsx`
- `app/(workspace)/content/new/page.tsx`
- `app/(workspace)/content/[id]/page.tsx`
- `components/layout/mobile-nav.tsx` (Studio-only top-bar omission; the Studio start page retains mobile navigation)
- `components/home/home-page.tsx`, `components/content/content-page.tsx` (blank Studio draft links)
- `app/globals.css`
- `DESIGN.md` (records Home's approved accent direction while leaving exact shades open for review)
- `tests/browser/phase-4.spec.ts`
- `package.json`, `pnpm-lock.yaml` (approved Radix Select dependency)
- `scripts/test-editor-saving.mjs`, `scripts/helpers/local-runtime.mjs` (component-test route and formatter mocks)
- `playwright.config.ts`
- `scripts/helpers/local-runtime.mjs`
- `artifacts/.gitignore`
- `docs/handoff/2026-11-24/PHASE-4-PROPOSAL.md`, `STABILIZATION-REPORT.md` (records accepted loading work), and this report

Unrelated work and original Stitch sources were preserved. Review the new start page, revised editor proportions, and remaining documented differences before recording visual acceptance. Studio AI, multi-version persistence, Supabase/provider integration and other deferred features remain outside this phase.
