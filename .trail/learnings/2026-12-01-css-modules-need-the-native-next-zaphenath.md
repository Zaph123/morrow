---
title: Keep the repo Tailwind rule scoped to global CSS
author: Zaphenath
date: 2026-12-01
branch: studio-discuss-styling-architecture
id: l-32ca0bdd
scope: repo
status: active
src: agent
touches:
  - app/globals.css
  - components/studio/discuss-panel.tsx
  - next.config.ts
  - scripts/helpers/local-runtime.mjs
  - scripts/test-editor-saving.mjs
  - tests/browser/phase-4.spec.ts
---

## Decided
In this repo, `next.config.ts` had a broad Turbopack CSS rule that sent `*.css` through `@tailwindcss/turbopack` with `as: "*.css"`. That rule also caught component `.module.css` files, so the Discuss module was not being transformed as expected. Restrict this rule to `globals.css` and let Next's built-in CSS Modules handling process `.module.css`; the module then receives hashed classes and scoped selectors in development and production.

## Tried and ruled out
Treating the imported CSS Module class map as undefined and compensating with global styles. This was a repository-specific Turbopack rule collision, not a general limitation of CSS Modules passing through PostCSS or Tailwind tooling; other rule configurations can process them correctly.

## Watch out
Keep this repo's Tailwind loader rule matched to the global stylesheet. Verify hashed module classes and computed browser styles in development and production when changing the rule or its loader chain.
