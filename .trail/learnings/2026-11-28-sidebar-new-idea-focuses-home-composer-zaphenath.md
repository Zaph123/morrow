---
title: Sidebar New idea focuses Home composer
author: Zaphenath
date: 2026-11-28
branch: studio-editor-correction
id: l-f78ef9f9
scope: repo
status: active
src: agent
touches:
  - app/globals.css
  - components/arc/breadcrumb/breadcrumb.tsx
  - components/content/content-editor.tsx
  - components/home/home-page.tsx
  - components/ideas/new-idea-link.tsx
  - components/studio/studio-page.tsx
  - components/studio/writing-surface.tsx
  - docs/handoff/2026-11-24/CAPTURE-SIDEBAR-INTERACTIONS-REPORT.md
  - docs/handoff/2026-11-24/PHASE-4-REPORT.md
  - package.json
---

## Decided
In `components/ideas/new-idea-link.tsx`, NewIdeaLink checks the current pathname: on `/` it dispatches `morrow:focus-home-capture`, which `components/home/home-page.tsx` handles by focusing the existing textarea; elsewhere it calls the shared capture controller. This avoids opening a modal over Home's already visible composer, while keeping the sidebar action useful on other routes.

## Tried and ruled out
Opening the dialog on Home obscured the existing composer and duplicated the same capture flow. A no-op button would give no feedback, so focusing the composer is the direct outcome.

## Watch out
The Home event should only focus the existing textarea. Keep Home's local text state and save handler unchanged, and preserve dialog behavior off the Home route.
