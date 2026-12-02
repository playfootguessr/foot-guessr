---
type: "Module"
title: "Practice mode"
description: "Endless random rounds with filters."
resource: "../../src/lib/practice.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Practice mode

* `practiceQuestion` filters by difficulty (`matchesFor`), competition group, Real Madrid and Barcelona (`FEATURED_CLUBS`), recent (matches from `2025-07-01`), then tries round types in shuffled order via `buildQuestion`.
* European Cup and Champions League are one filter group. UI: `src/Practice.tsx`.
* See [CLAUDE.md, Real Madrid & Barcelona](../../CLAUDE.md#real-madrid--barcelona), [Leagues and recent focus](leagues.md).
* Hot now filter: `hot` keeps matches dated within the last 4 months up to today (`isHotMatch`, device date). Not used by Daily.
