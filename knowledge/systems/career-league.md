---
type: "System"
title: "Career league, tactics and live match"
description: "Each career season is a simulated ten-team division: a tactics board before the season, results and table after every moment, and the last matchday played live with a half-time team talk."
resource: "../../src/lib/career-league.ts"
tags: ["systems", "career", "simulation"]
generated:
  by: "claude-code/claude-opus-5-5"
  at: "2026-12-04T00:00:00Z"
---

# Career league, tactics and live match

Branch `career-pitch`. Turns a [Career mode](career-mode.md) season into a simulation. Rules in `src/lib/career-league.ts` (pure, seeded, tested in `career-league.test.ts`), screens in `src/CareerLeague.tsx`, names in `src/data/league.json`.

## The division

* One division per club level (`divisions` in `league.json`: Regional League up to Premier Division). Ten teams: your club, the other career club of the same level, and eight fictional rivals with seeded strengths (about 46 to 64).
* Home and away, 18 matchdays (circle method). Your last game is always against the strongest rival.
* The matchdays are split across the season's moments: 4, 9, 13, then 18 (`roundsAfter`). Each stretch uses the meters after that moment: `yourStrength` = 50 + (form + fans + respect - 165) / 5 + the formation's fit for your position.

## Matches

* `playMatch` simulates half by half with Poisson goals: expected goals 1.3 x exp(strength gap / 18), with a small home edge. It places goals, chances, saves, shots off the post and yellow cards on the minute. Your share of your team's goals depends on position and form; your own events carry the name `@you`.
* The first half never depends on the half-time talk, so the live match can stop at 45 minutes, ask, and play the second half with the chosen mentality. `keyMatch` is the same match the table counts (tested).

## Tactics

* `FORMATIONS` (4-3-3, 4-4-2, 4-2-3-1, 3-5-2, 5-3-2): attack and defence modifiers, a fit per position (shown as stars) and the player's own spot on the board.
* `STYLES`: Go for it (x1.2 scored, x1.15 conceded), Balanced, Sit deep (x0.78 and x0.76). Going for it pays for a strong side and sitting deep for a weak one (tested): a real choice, not a best answer.
* Saved as `tactic` in the career state; picked every pre-season (`tactics` phase), defaulting to the best fit, balanced.

## In the career

* `playSeason(state, scenarios, picks, halftime?)` builds the league with `leagueFor` and stores a `league` summary (position, points, record) in the season record.
* The league title is finishing top of the table (club level 3 and up). Without a league (old callers of `seasonOutcome`), the old meter rule applies. The continental cup still uses the meters.
* `storyTarget` plays the default tactic and no half-time change.

## Screens (`src/CareerLeague.tsx`)

* `TacticsBoard`: an SVG pitch; the dots glide to a new shape with a little overshoot, and your spot glows gold.
* `LeagueUpdate` (in `Career.tsx`) after each moment: your results as score chips, then `LeagueTable` with arrows for who moved and the promotion and relegation zones.
* `LiveMatch`: 90 minutes in about 30 seconds (x3 and skip), both teams as dots that slide with the ball, press and close it down, a separation pass so no two dots overlap, a goal banner, a commentary feed and the half-time team talk.
* None of these sit inside a blurred card, and the motion is CSS transforms, so the live match does not make the browser redo a blur every frame (see [Pitch drills](pitch-drills.md) on lag).

## Jiggly numbers (`src/Jiggle.tsx`)

* A number that changes counts to its new value, bounces like jelly (up) or wobbles (down), glows green or red, and floats a +n chip. Used on the meters, the six attributes, the overall rating, the money strip, the league position and points, and the live score.
* At the end of a season the player card counts from where it stood before the season was banked.
* With reduced motion there is no bounce or counting, only a short colour chip.
