---
title: Cross-origin Auth mocks must expose the API version header
author: Zaphenath
date: 2026-12-11
branch: homepage-hallmark-redesign
id: l-199f3237
scope: repo
status: active
src: agent
---

## Decided
Cross-origin browser Auth mocks that use the modern code property must expose X-Supabase-Api-Version with Access-Control-Expose-Headers. The installed auth-js parser reads code only when that version header is visible and new enough, otherwise it uses legacy error_code. This applies to SDK-direct calls; Morrow's same-origin recovery completion endpoint reads its own code property directly.

## Tried and ruled out
Adding a synthetic identity GET alone did not resolve the Account regression. The SDK still returned HTTP 422 with code undefined because CORS hid the custom version header. Inspecting the installed SDK parser identified the cause. Do not parse diagnostic messages or weaken production error handling to accommodate an incomplete fixture.

## Watch out
Keep exact application response-shape regressions separate from realistic SDK transport fixtures. Count the final focused passes separately from earlier mixed or readiness-failed runs. No real passwords, sessions, provider writes or credentials are needed to test these contracts.
