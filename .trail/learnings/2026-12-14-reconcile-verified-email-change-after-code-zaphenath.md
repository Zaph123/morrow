---
title: Reconcile verified email change after code exchange failure
author: Zaphenath
date: 2026-12-14
branch: staging
id: l-de40e691
scope: repo
status: active
src: agent
touches:
  - ".env.sample"
  - app/auth/callback/route.ts
  - lib/auth/email-change-flow.ts
  - scripts/test-auth-email-change.mjs
---

## Decided
For Supabase secure email change, an auth-code exchange error can coexist with a completed email update. After a failed exchange, fetch the current user and treat the change as complete only when the authenticated user ID is unchanged, the pre-exchange `new_email` matches the current email, the current email differs from the prior email, and `new_email` is cleared. Issue the normal verified completion event only for this state.

## Tried and ruled out
Do not suppress every exchange error or infer completion from callback query parameters or the Account page appearance alone. Keep the failure state unless the server-verified identity transition proves completion.

## Watch out
Keep confirmation credentials and full callback URLs out of application logs and shared diagnostics. Test confirmed reconciliation, unchanged pending state, and identity mismatch separately.
