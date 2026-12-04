---
title: Auth pages need a request boundary before Supabase calls
author: Zaphenath
date: 2026-12-04
branch: staging
id: l-6f6e5b56
scope: repo
status: active
src: agent
touches:
  - app/(auth)/sign-in/page.tsx
  - app/(auth)/sign-up/page.tsx
  - app/(workspace)/settings/page.tsx
  - components/auth/auth-page.tsx
  - proxy.ts
  - tests/browser/auth-account.spec.ts
---

## Decided
With Next 16 Cache Components enabled, auth pages that fetch provider capability or read a Supabase session should await `connection()` before those request-bound operations. The auth UI stays request-rendered while safe page shells can remain partially prerendered.

## Tried and ruled out
Relying only on async `searchParams` and `fetch(..., { cache: "no-store" })` did not prevent blocking-prerender diagnostics. Supabase session verification can also touch time-dependent SDK state during prerender.

## Watch out
Add the request boundary before server-side provider-settings and session calls on sign-in, sign-up, and account pages. Keep provider checks server-only; do not weaken caching globally or expose credentials.
