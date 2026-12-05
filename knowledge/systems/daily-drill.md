---
type: "System"
title: "Today's drill"
description: "One playable 3D drill a day, the same for everyone: rotation, seed, saving, streak, share line and the Home card."
resource: "../../src/lib/daily-drill.ts"
tags: ["systems", "retention", "3d", "pitch"]
generated:
  by: "claude-code/claude-opus-5-5"
  at: "2026-12-05T00:00:00Z"
---

# Today's drill

Branch `daily-drill`. Retention feature R1: a reason to come back every day besides the Daily quiz. It plays the [Pitch drills (playable 3D)](pitch-drills.md) outside Career.

## Rules: `src/lib/daily-drill.ts` (pure, tested in `daily-drill.test.ts`)

* `drillOfDay(key)` rotates penalties, dodge the shots and free kicks by the Daily's day number, so the same drill never comes twice in a row and everyone gets the same one.
* `drillSeed(key)` (`drill:<date>`) gives everyone the same shooters, volleys and free-kick spots; the skill is always `TRAINING_SKILL` (no career form or club).
* `drillSquares` turns made/of into five squares (green full, yellow half, white empty); `drillShareText` gives `Football Guessr drill #<day> · <emoji> made/of <squares>`, the streak line from two days, and the link.
* `src/lib/drills.ts` holds only the drill names and blurbs, so the Home card shows them without loading the drill rules (`pitch.ts` re-exports them).

## Saving: `src/lib/progress.ts`

* `drills` in the progress object, one `DrillDay` (drill, made, of, score) per date. `recordDrill` never overwrites a saved day: the first finished try counts. `migrate` keeps only well-formed entries. The streak is `streakInfo(drills)`, separate from the Daily's.
* Leaving mid-drill saves nothing, so a player can start again; only a finished try is recorded.

## Screen: `src/DailyDrill.tsx`

* Intro (drill, blurb, "one try counts"), the full-screen drill (`PitchGame`, lazy), then the result: made/of, squares, score, streak, Share result (clipboard, prompt fallback) and tomorrow's drill. A Home card ("Today's drill #n", cover `public/images/drill-cover.webp`, a render of the dodge drill) opens it and shows "✓ Played" once done.
* Events (names only): `drill-daily-finished`, `drill-daily-shared`, listed in `scripts/credits.mjs` for the privacy page.
