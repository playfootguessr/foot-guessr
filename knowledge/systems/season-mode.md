---
type: "System"
title: "Season mode (One season)"
description: "A fictional one-season career story: pick a position, ten moments, three meters, seven endings."
resource: "../../CLAUDE.md"
tags: ["systems", "season"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-04T00:00:00Z"
---

# Season mode (One season)

Merged to `main` (PR #1, commit b18ec35, 2026-12-03) and live at https://playfootguessr.github.io/foot-guessr/. Source files named below are on `main`. Career mode builds on this engine: see [Career mode](career-mode.md). The single season is reached from Career: Career, "Daily career, stories and Panthéon", "Play a single season".

* UI: `src/Season.tsx`; content is data in `src/data/season.json` (3 `positions`, 10 `scenarios`, 7 `endings`: legend, form, fans, rep, rising, squad, youth). Adding a moment needs no code.
* Three meters: Form, Fans, Respect. Each choice moves them; the ending comes from the final state.
* Fictional story: no real players, clubs or logos. The two football rules it teaches (a foul inside the area is a penalty; level with the second-last defender is not offside) are listed as claims in `scripts/claims.mjs` and checked by `npm run verify claims`.
* Analytics events `season-finished` and `season-shared` (`src/lib/analytics.ts`, event name only).
* Every sentence goes through `t()` with Arabic in `src/lib/ar.ts`; the story text itself is English only so far.
* Home: the "One season" card is first in the grid, has a cover poster (`public/images/season-cover.png`) and a gold glow (`.season-card`, `.season-badge` in `src/index.css`); on desktop a live 3D cover appears after about 1.2 s of hover. See [Season 3D scenes](season-3d.md).
