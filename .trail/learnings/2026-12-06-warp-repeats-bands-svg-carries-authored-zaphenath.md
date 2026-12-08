---
title: Warp repeats bands; SVG carries authored auth curves
author: Zaphenath
date: 2026-12-06
branch: auth-panel-hallmark-redesign
id: l-8eca671c
scope: repo
status: active
src: agent
touches:
  - app/globals.css
  - components/auth/auth-page.tsx
  - components/auth/auth-visual.tsx
---

## Decided
Keep Warp for a subtle live surface layer, but use a semantic-token SVG as the authored auth-panel geometry and reduced-motion fallback. The approved composition needs two asymmetric curved boundaries that are not expressible in Warp's preset shape field.

## Tried and ruled out
Warp `stripes` produced multiple repeating diagonal ribbons. Warp `edge` alone rendered as a diffuse wash. Lowering their distortion did not produce the single broad sweeping seam in the reference.

## Watch out
Verify the WebGL canvas actually mounted before judging motion or capturing video. A mounted canvas proves the shader runs, not that its shape matches the reference. Browser checks also need to inspect the static SVG fallback and reduced-motion path.
