---
title: Controlled responsive modals need an external focus return target
author: Zaphenath
date: 2026-12-11
branch: homepage-hallmark-redesign
id: l-2f5acbb9
scope: repo
status: active
src: agent
touches:
  - DESIGN.md
  - app/(auth)/sign-up/page.tsx
  - app/(workspace)/settings/page.tsx
  - app/auth-preview/page.tsx
  - components/account/sidebar-sign-out.tsx
  - components/account/you-account.tsx
  - components/arc/bottom-sheet/bottom-sheet.tsx
  - components/arc/toast-stack/toast-stack.tsx
  - components/auth/auth-loading.tsx
  - components/auth/auth-page.tsx
---

## Decided
Controlled responsive modals opened by external buttons must remember the launcher and restore focus on close. Morrow's ResponsiveDialogDrawer now uses the existing dialog/sheet auto-focus callbacks for this. Brief password-update confirmations use the existing toast stack, emitted only by a successful update callback; errors and confirmation instructions stay inline.

## Tried and ruled out
Relying on Radix's default trigger restoration failed when no DialogTrigger was registered. Hovering the toast viewport was not a valid timer test because the visible hit target is the notification content. Pausing the entire page clock interfered with Motion dialog exits; final toast checks use real shared timing and immediately hover the notification content.

## Watch out
Check desktop dialogs and touch-enabled mobile sheets independently. Forward callbacks through the inner Sheet as well as its outer component. Preserve the sheet's normal opening focus. Use structured provider codes before HTTP 429 fallback; only actual fetch/network failures warrant connection advice. Mock email requests for regression tests.
