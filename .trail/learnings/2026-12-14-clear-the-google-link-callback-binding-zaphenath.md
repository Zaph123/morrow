---
title: Clear the Google link callback binding cookie
author: Zaphenath
date: 2026-12-14
branch: staging
id: l-d526b823
scope: repo
status: active
src: agent
touches:
  - ".env.sample"
  - app/auth/callback/route.ts
  - components/auth/auth-page.tsx
  - docs/handoff/2026-11-24/AUTH-YOU-CORRECTIONS-CHECKLIST.md
  - lib/auth/email-change-flow.ts
  - scripts/test-auth-email-change.mjs
  - tests/browser/auth-feedback.spec.ts
---

## Decided
Google identity-link callback failures should return to Account with the existing link-failure state so the user can retry without a generic sign-in error. Bind success to the signed-in user ID recorded before OAuth and require it to match both the initiating HttpOnly cookie and post-exchange verified user.

## Tried and ruled out
Accepting a successful OAuth code exchange as proof of identity linking is insufficient. A link callback can exchange credentials but fail the initiating identity guard; it must not show the success state. Deleting the binding cookie with a different path does not clear the callback-scoped cookie.

## Watch out
Clear `morrow-google-link-user` with the same `/auth/callback` path and security attributes used when setting it on success, cancellation, and failure. Keep local fixtures synthetic; do not test by triggering real authorization.
