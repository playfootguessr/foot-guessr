---
type: "System"
title: "Career mode"
description: "A multi-season fictional career from age 16 to retirement, built on the One season engine."
resource: "../../CLAUDE.md"
tags: ["systems", "career", "season"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-04T00:00:00Z"
---

# Career mode

Summary of [CLAUDE.md, Career mode](../../CLAUDE.md); the source files (`src/lib/career.ts`, `src/data/career.json`, `src/Career.tsx`) are on `main`.

* Creation: position, origin, youth, entourage, childhood dream, first club, each with a random button. Choices set starting meters; the dream pays `dreamBonus` if fulfilled and costs `dreamPenalty` if not.
* A season is 4 scenarios for the life stage, picked by the seeded RNG; meters ease back to 50 between seasons; then the player stays or picks one of two fictional club offers.
* Saved after every season as `career` in the progress object, plus `careerStats` (plays, best score, badges, Panthéon of the 10 best), both only in `src/lib/progress.ts`.
* Modes: free (own seed, shareable as `#career=<seed>.<score>`), daily (seed from the date) and story (fixed seed). Nothing is sent; no accounts, shared leagues or shop.
* Each scenario may name a `scene3d` id from `src/season3d/scenes.ts`; see [Season 3D scenes](season-3d.md). A missing id leaves a blank card, so add the scene before the scenario.
* Balance is tested by simulation in `career.test.ts`; re-tune `career.json` and the test together.
