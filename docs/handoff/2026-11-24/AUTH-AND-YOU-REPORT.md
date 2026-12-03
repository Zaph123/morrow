# Authentication and You Account phase report

**Status:** Implementation is ready for review. Actual signup, sign-in, email, recovery, Google OAuth, and authenticated-account flows remain unverified against a designated test identity.

## Scope delivered

- Added `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/auth/callback`, and `/auth/link-google` flows. Email callbacks accept the PKCE `code` form and typed `token_hash` links; recovery is available only after the server verifies the Auth user and binds a short-lived HttpOnly recovery marker to that user ID.
- Added signed-out, loading and failure states to You/Account and an authenticated Account view based on server-verified claims and `getUser()`. Session refresh remains in the existing Supabase proxy.
- Google sign-in and authenticated identity linking use distinct flows. Provider availability is read from Auth settings; Morrow does not enable providers or edit hosted settings. The link callback verifies that the authenticated user ID remains unchanged.
- Email and password controls use the existing responsive dialog/sheet primitive. Sign-out uses local Auth scope only and never edits Morrow local-storage records. Existing ideas and drafts remain available across signup, sign-in, sign-out and account switching.
- The exact approved device-local notice is shown in sign-in, signup, recovery, and You/Account experiences. The account screen explicitly says account-private cloud storage and device-cache isolation are future requirements. Morrow makes no account-privacy or cloud-save claim.
- No profile schema, cloud draft storage, migration, dependency, provider call, authentication fixture, or hosted setting change was added. `.env.local` was preserved; its values were not printed or copied into this report.

## Design references and captures

Account structure follows the selected You desktop profile HTML and related mobile Account/password-change sources under `artifacts/references/stitch/`. The blank desktop Account PNG was not treated as the target. The auth forms have no selected Stitch screen, so they follow the existing auth contract and Morrow's neutral/lime/DM Sans system.

Current screenshots were captured from an isolated production build with Supabase configuration absent. They are temporary regression/review evidence outside Git:

- `sign-in-desktop.png`, `sign-in-mobile.png`, `sign-up-desktop.png`
- `you-account-desktop.png`, `you-account-mobile.png` (signed-out You state)

No authenticated-account screenshot is included because no designated test identity was available. The captures do not contain credentials or real account data.

## Configuration needed before live-flow acceptance

Repository environment names are `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SITE_URL`. Keep the publishable key public; no service-role or secret key is consumed by this implementation. `SITE_URL` must match the current app origin. In the existing Supabase project, configure the Auth Site URL and allowlisted redirect URLs for `/auth/callback`, email confirmation, email change, recovery and Google OAuth as applicable; configure email delivery/templates and password policy; enable Google only if desired, then set its credentials in Supabase. These are external setup steps and have not been performed.

## Verification evidence

- Isolated Next.js 16.4.6 production build: passed, including production TypeScript and static/partial prerender generation. The regular `.next` directory was not used or overwritten because its owning process could not be established.
- Installed Edge Playwright against the isolated production server with Supabase environment values absent: **3/3 passed**. It checked desktop/mobile sign-in and signup, the exact device-local notice, device-local storage-key retention on signed-out You, and rejection of an unsafe OAuth callback destination.
- `pnpm test:auth-redirects`: passed for same-origin destinations and both callback formats.
- `pnpm test:supabase-config`: passed for missing/partial/invalid configuration and no client/cookie/session work when unconfigured.
- Existing local persistence protection suite: **6/6 passed**.
- Focused ESLint: passed with no diagnostics. `git diff --check`: passed (Git printed only existing line-ending normalization notices).
- Actual-project check was read-only: the Auth settings endpoint reported Google disabled for the configured project at review time. No hosted settings were changed and no authentication flow was submitted.

## Remaining verification boundary

Live signup/confirmation/resend, sign-in, reset, email-change confirmation, Google sign-in/linking, and sign-out against Supabase are **blocked pending** external callback/email/provider configuration and designated test identities. The implementation has not been represented as authenticated or cloud-persistent. Review the temporary screenshots, then run those flows with disposable designated identities after configuration. Existing local records remain browser-local and are intentionally not isolated by account; account-private storage and device-cache isolation must be implemented before Morrow claims account-based data privacy.
