---
type: "Module"
title: "Timing and speed bonus"
description: "Seconds per round type and the bonus formula."
resource: "../../src/lib/timing.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Timing and speed bonus

* `TIME_LIMITS_S`: map-year 35, which-final 14, name-stadium 14, who-scored 10, guess-score 15, guess-number 15, order-these 30, lineup-reveal none, transfer-fee 15, transfer-club 8, transfer-player 10, transfer-face 18.
* `timeBonus(score, elapsedMs, limit)`: 0 if no limit or score 0; else `round(100 * (1 - elapsed/limit)^1.5 * min(1, score/1000))`, with the speed term clamped to 0-1.
* `MAX_BONUS = 100`, `MAX_ROUND_POINTS = 1100`; `roundPoints = score + bonus`.
* Squares and colours use accuracy only ([CLAUDE.md, Timer and speed bonus](../../CLAUDE.md#timer-and-speed-bonus)). UI in [Timer UI](timer-ui.md).
