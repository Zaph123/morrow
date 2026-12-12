---
title: Secure email change has an intermediate confirmation
author: Zaphenath
date: 2026-12-12
branch: staging
id: l-2eab013f
scope: repo
status: active
src: agent
touches:
  - app/(workspace)/settings/page.tsx
  - app/auth-preview/page.tsx
  - app/auth/callback/route.ts
  - components/account/you-account.tsx
  - docs/handoff/2026-11-24/AUTH-YOU-CORRECTIONS-CHECKLIST.md
  - tests/browser/auth-account.spec.ts
  - tests/browser/auth-feedback.spec.ts
---

## Decided
Supabase Secure Email Change may confirm one address first without returning an auth code or session. Treat the provider's exact intermediate confirmation message as pending only after a verified user lookup confirms `new_email`; final completion requires a verified callback and identity check. Query parameters alone must never trigger a completion notice.

## Tried and ruled out
Routing every callback without `code` or `token_hash` to the generic sign-in error incorrectly treats the first confirmed inbox as a broken login link.

## Watch out
The pending stage and completed stage have different credential/session behavior. Keep local ideas and drafts outside this flow, avoid reusing confirmation links, and do not infer success from a URL query.
