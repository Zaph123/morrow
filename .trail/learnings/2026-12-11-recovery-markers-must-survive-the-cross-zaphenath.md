---
title: Recovery markers must survive the cross-site email redirect
author: Zaphenath
date: 2026-12-11
branch: homepage-hallmark-redesign
id: l-dc342e5d
scope: repo
status: active
src: agent
---

## Decided
The recovery marker must use SameSite=Lax. Email verification starts on another site; Edge withholds a Strict marker on the immediate redirected reset-page request, leaving the legitimate reset button disabled. Keep the HTTP-only short-lived marker, server-verified user match and exact configured-Origin POST guard. The recovery page must enter request-time rendering inside Suspense before Supabase inspects token timestamps.

## Tried and ruled out
RHF isValid and missing blur were not the disabled predicate; the predicate was recoveryAvailable/configuration/pending. A synthetic cross-site link click reproduced Strict=false versus Lax=true for marker receipt. Direct address-bar navigation alone did not reproduce the cookie issue.

## Watch out
A flow=recovery query alone never authorizes password updates. Do not log recovery URLs, codes, passwords or cookies. Distinguish a local fixture from a live reset. Existing dev Turbopack CSS can remain stale: verify actual computed selection tokens in a fresh isolated build before blaming focus or OS selection.
