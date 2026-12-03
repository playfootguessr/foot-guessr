---
type: "System"
title: "Season 3D scenes"
description: "Ten animated three.js scenes for the season story, lazy-loaded, with a bundled CC0 figure."
resource: "../../CLAUDE.md"
tags: ["systems", "season", "3d"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-03T00:00:00Z"
---

# Season 3D scenes

Branch `season-mode`, folder `src/season3d/`.

* `Scene3D.tsx`: lazy-loaded React component (`SCENES[id]`), toon materials, ACES tone mapping, `UnrealBloomPass` that switches itself off after about 45 slow frames, vignette, about 30 fps, nothing while the tab is hidden, a still frame under reduced motion, WebGL check with fallback to the poster.
* `scenes.ts`: ten builders (preseason, penalty, defeat, offside, offer, ankle, derby, post, armband, final). `kit.ts`: stadium, crowd, floodlights, goal net, particles, `cameraWork`.
* `actors.ts` + `figure.glb`: the player is the CC0 "Universal Animation Library" figure by Quaternius, trimmed to 12 clips (495 KB, about 206 KB gzipped), imported with `?inline` (`assetsInclude: ['**/*.glb']` in `vite.config.ts`) and parsed from memory, so no network request (the no-backend test stays green). Colours are painted per vertex by body height. Poses are a pure function of time (`actor.at(clip, t)`), with small bone offsets on top.
* Test hook: `window.__seek(t)` exists only when the `at` prop is set; screenshots and social videos use it.
* Licence: CC0 needs no credit, but record it on the privacy/credits page (`scripts/credits.mjs`): not done yet.
* Known weak spots: press room, medical room, phone scene, tunnel; preseason bench sitting pose clipped into the bench (seat lowered, still reported as not fixed). Real-phone smoothness is untested.
