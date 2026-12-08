# Auth panel critique and redesign

**Hallmark · v2.0.0** · Scope: shared sign-in/sign-up panel · Theme: Morrow light neutral, lime and DM Sans (locked) · Branch: `auth-panel-hallmark-redesign`

## Direction

Keep sign-in and signup on the same visual panel and preserve the approved copy, three-card order, first-white/other-frosted treatment, and current logo placement. The signature is the sweeping curved lime refraction, with ivory/sage fields and forest depth. The intended task remains the auth form; the art supports Morrow’s capture-to-writing story without becoming an overlay or interactive element.

## Changes

- Matched the desktop split to the supplied 1488×1050 signup reference: panel begins at x=697 (reference x=698), with the shared 46:54 form/panel split.
- Rebuilt the shared panel’s static composition as accessible-hidden SVG surfaces: pale upper field, right-side forest depth, one sweeping lime seam, and a secondary return curve. Sign-in and signup share the exact same artwork and cards; only the approved copy prop varies.
- Kept the supported `@paper-design/shaders-react` Warp component as a subtle live surface treatment on desktop. The static vector composition is also the reduced-motion and unsupported-WebGL fallback.
- Raised panel heading, supporting copy and story-card typography to the reference scale. At 1488×1050, the copy and 146px cards now align closely with the reference’s lower content group.
- Preserved the approved logo placement, auth form fields, copy, validation, controls and behavior. No dependencies or auth logic changed.

## Shader limitation

The installed Warp shader exposes periodic `stripes` and diffuse `edge` patterns. `stripes` produced repeated diagonal bands; `edge` alone produced a broad but indistinct wash. Neither can author the reference’s two specific, asymmetric curved boundaries. The final treatment therefore uses the SVG curves for the reference geometry and keeps Warp low-opacity (`0.1`, soft-light, `edge`) as a live texture layer. It does not claim that Warp itself generates the reference geometry. With reduced motion or unavailable WebGL, the same SVG artwork remains visible without animation.

## Matched captures

Before and after captures use the same local Edge browser, empty form fixtures, viewport dimensions, and reduced-motion preference (`no-preference`). The matched 1440×900 and 390×844 pairs both retain the same Next.js development badge; the exact 1488×1050 comparison hides that badge because it is not part of the product. The approved reference is [auth-page.png](../artifacts/references/auth/auth-page.png), 1488×1050. Capture output is local regression evidence, not user acceptance.

| State | Before | After | Reference |
| --- | --- | --- | --- |
| Sign-in desktop, 1440×900 | [PNG](before/sign-in-1440x900.png) | [PNG](after/sign-in-1440x900.png) | Shared panel treatment; no separate sign-in image |
| Sign-up desktop, 1440×900 | [PNG](before/sign-up-1440x900.png) | [PNG](after/sign-up-1440x900.png) | Shared panel treatment; no separate image at this size |
| Sign-in mobile, 390×844 | [PNG](before/sign-in-390x844.png) | [PNG](after/sign-in-390x844.png) | Mobile form adaptation; panel is desktop-only |
| Sign-up mobile, 390×844 | [PNG](before/sign-up-390x844.png) | [PNG](after/sign-up-390x844.png) | Mobile form adaptation; panel is desktop-only |
| Sign-up desktop, 1488×1050 | — | [PNG](after/sign-up-1488x1050.png) | [PNG](../artifacts/references/auth/auth-page.png) |
| Animated shader, 1488×1050 | — | [WebM](after/video/auth-shader.webm) | Motion is supporting texture, not the reference geometry |

## Verification

- Dev Edge captures at 1440×900, 390×844 and 1488×1050 completed with no page errors. At desktop the panel measured 745×870 at 1440×900; at mobile it was hidden and the page had no horizontal overflow.
- Browser checks passed for custom (non-native-popup) form validation, invalid email after blur, first-invalid focus on submit, retained field values, password confirmation mismatch and correction, semantic email/password autocomplete, desktop-only shader canvas, reduced-motion canvas removal, and the computed 600 button weight.
- Computed card styles confirmed the first card is white and the other two use 36% white with 12px backdrop blur.
- A short live recording was captured. The first video assertion ran before the canvas mounted and failed; the corrected run waited for the actual canvas, compared two frames and recorded the animation successfully.
- Production `next build` passed in an isolated source copy on Next.js 16.4.6. Production-server captures at 1440×900 and 390×844 had no page errors and reported the same shader/card styles. This avoided touching the existing development server’s `.next` directory.
- `tsc --noEmit` passed. Focused ESLint passed with no findings. `git diff --check` passed with existing LF/CRLF normalization notices.
- Hallmark `sloplint --kept` retained 5/5 links, 3/3 fields and 5/5 handlers. It still reports a static `:focus-visible` failure and `:active`/`:disabled` reflexes in `auth-page.tsx`; these styles come from the imported shared Input/Button primitives and the browser confirmed the actual focus ring. The render tier could not run because `puppeteer-core` is unavailable; Playwright Edge provided the real-browser captures and checks instead.

## Review gate

Engineering visual judgment for the matched signup reference at 1488×1050: **90/100**. Panel start, seam endpoints, lower copy baseline and card bounds are close to the reference. Remaining differences: the generated panel has less luminous central green than the supplied image, a narrower forest region, and the accepted Morrow logo placement differs from the mockup. The current logo placement was explicitly accepted and remains unchanged. Mobile has no supplied matching auth reference, so it is not assigned a reference-fidelity score. Visual acceptance remains the user’s decision.
