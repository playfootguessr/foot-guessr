---
type: "Module"
title: "Daily picker"
description: "Deterministic choice of the 5 daily questions."
resource: "../../src/lib/daily.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Daily picker

* `pickDaily(seed, { matches, images })` returns 5 `Question`s (`ROUNDS_PER_DAY`). Same seed gives the same set; up to 200 attempts, then it throws.
* Rules in code: no round type repeats; `MAX_EASY_MATCHES = 1` (difficulty 1); `MAX_PHOTO_ROUNDS = 3`.
* Seed is the local date key `YYYY-MM-DD` (`dateKey`). Day number 1 is `LAUNCH_DATE = '2026-11-30'`.
* Uses [Seeded RNG](seeded-rng.md). `buildQuestion` is also used by Practice.
* `isEligible` decides which matches fit each round type (photo availability, scorers, lineups, number target).
* Context photos for text rounds: `contextImage`, subjects stadium, crowd or trophy only.
* See [CLAUDE.md, Game modes](../../CLAUDE.md#game-modes), [Rooms (play with friends)](rooms.md).

## Not verified

The doc comment above `pickDaily` says "at most two photo rounds" but the constant is 3; CLAUDE.md also says 3.
* Score mix: `SCORE_TYPES` (who-scored, guess-score, which-final, lineup-reveal, guess-number) must make up at least `MIN_SCORE_ROUNDS = 3` of the 5 rounds, otherwise the draw is rejected and redrawn. Transfers never appear in Daily. A 60-day unit test proves it.
