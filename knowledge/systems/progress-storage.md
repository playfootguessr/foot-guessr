---
type: "Module"
title: "Progress and localStorage"
description: "The only persistence: daily results, streak, learned lessons, language, sound."
resource: "../../src/lib/progress.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Progress and localStorage

* Storage key `football-guessr:v1`. `Progress = { days, learned?, lang?, feedback? }`; `DayResult = { total, squares, rounds[{ type, matchId, score, bonus? }] }`.
* `loadProgress` falls back to `{ days: {} }` on missing or corrupt data; `saveProgress` ignores storage errors.
* `streakInfo(days, today)` counts back from today, or yesterday if today is unplayed; also returns the best run. `personalBest` ignores an optional day.
* Only this file may use `localStorage`: [No-backend policy test](no-backend-test.md).

## Today's drill

`drills`: one result per date (`recordDrill`, never overwritten), validated in `migrate`. See [Today's drill](daily-drill.md).
