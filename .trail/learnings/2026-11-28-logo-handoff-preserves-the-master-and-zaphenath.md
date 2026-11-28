---
title: Logo handoff preserves the master and uses existing Tailwind styles
author: Zaphenath
date: 2026-11-28
branch: brand/logo-handoff
id: l-68a76744
scope: repo
status: active
src: agent
touches:
  - DESIGN.md
  - app/favicon.ico
  - app/globals.css
  - app/layout.tsx
  - components/arc/breadcrumb/breadcrumb.tsx
  - components/content/content-editor.tsx
  - components/home/home-page.tsx
  - components/ideas/new-idea-link.tsx
  - components/layout/app-sidebar.tsx
  - components/studio/studio-page.tsx
---

## Decided
The logo handoff uses the supplied master path unchanged, currentColor, and the existing DM Sans/Tailwind setup. The founder excluded all optical16 assets and title-case lockups. Desktop branding sits above the existing New idea row; retain its controls and navigation spacing.

## Tried and ruled out
A new logo CSS module compiled but its rules did not reach the observed dev-browser lockup through the current CSS pipeline. Use existing Tailwind utilities for this small lockup; do not broaden the branding task into stylesheet-loader changes.

## Watch out
usage.txt permits a title-case alternate and optical icons, but the founder's explicit handoff overrides those options. The Apple icon is a square, full-bleed lime raster derived from the supplied rounded 512px export. No auth/login screen exists yet. Full-project lint currently reports unrelated CommonJS-import errors in Trail hooks and a verification script, plus Home hook warnings.
