---
type: "Round Type"
title: "Round interface and registry"
description: "The shared props and the table that maps a round type to its component."
resource: "../../src/rounds/types.ts"
tags: ["rounds"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Round interface and registry

* `RoundProps`: `question`, `matches`, optional `image`, `allMatches`, `onComplete(result)`. The component owns its reveal and calls `onComplete` after the player dismisses it.
* `RoundResult`: `score` (0-1000, accuracy only), optional `bonus`, `answer`.
* `src/rounds/registry.ts` maps all 8 `RoundType` values to components; `map-year` is lazy-loaded so Leaflet loads on demand.
* `RoundHost` in `src/Game.tsx` resolves matches, adds a context photo for text rounds and wraps the round in `TimedRound` ([Timer UI](../systems/timer-ui.md)).
* Scoring functions are in `src/lib/scoring.ts`; seconds per type in [Timing and speed bonus](../systems/timing-and-speed-bonus.md).
* See [CLAUDE.md, Round types](../../CLAUDE.md#round-types).
