---
title: Keep auth request work under page Suspense
author: Zaphenath
date: 2026-12-04
branch: staging
id: l-50f507e6
scope: repo
status: active
replaces: l-6f6e5b56
src: agent
touches:
  - app/(auth)/sign-in/page.tsx
  - app/(auth)/sign-up/page.tsx
  - app/(workspace)/settings/page.tsx
---

## Decided
With Next 16 Cache Components enabled, request-time work such as `connection()`, async `searchParams`, provider capability fetches, and Supabase session verification must be rendered beneath a Suspense boundary local to the route page. A parent auth layout boundary did not suffice for the reported navigation warning. Keep the page shell synchronous; put the request-bound work in an async child and provide the route-appropriate fallback.

## Tried and ruled out
Putting `await connection()` directly in the page component avoided build-time evaluation but produced a runtime warning that uncached data was accessed outside Suspense. A Suspense boundary in the parent layout alone did not satisfy this route's navigation behavior.

## Watch out
Apply the same shape to sign-in, sign-up, and Settings where these request-time calls occur. Keep Supabase checks server-only and do not disable caching globally or expose credentials.
