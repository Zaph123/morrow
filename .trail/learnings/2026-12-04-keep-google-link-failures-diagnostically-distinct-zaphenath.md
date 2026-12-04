---
title: Keep Google link failures diagnostically distinct
author: Zaphenath
date: 2026-12-04
branch: staging
id: l-c744d5ca
scope: repo
status: active
src: agent
touches:
  - app/auth/link-google/route.ts
  - app/(workspace)/settings/page.tsx
  - components/account/you-account.tsx
  - components/auth/auth-page.tsx
---

## Decided
The Google identity-link route must distinguish configured-origin mismatch, an explicit provider-disabled response, and a Supabase `linkIdentity` failure. Collapsing all three into `google-unavailable` gave users a false instruction to enable Google even when the provider was already enabled. The generic failure UI should state that the account and device-local work are unchanged; server diagnostics can include only the returned error code and HTTP status.

## Tried and ruled out
A generic ?confirm Google is enabled? message did not help when the provider was enabled. The route had several distinct branches that all returned the same query parameter, so the screenshot alone could not identify which branch ran.

## Watch out
Do not print Auth response bodies, tokens, cookies, or email addresses in logs. Keep foreground auth failures in a persistent inline Alert; a disappearing toast is not enough for a failed password or identity-link action.
