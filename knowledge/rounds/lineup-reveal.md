---
type: "Round Type"
title: "Round: lineup-reveal"
description: "Starting XI revealed name by name; guess the match."
resource: "../../src/rounds/LineupReveal.tsx"
tags: ["rounds"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Round: lineup-reveal

* A new name appears every 2,500 ms (`REVEAL_EVERY_MS`). Options: the match plus 3 `plausibleMatches`.
* `scoreLineupReveal`: 1000 minus 80 per name revealed, 0 if wrong, never below 0.
* No timer (`null` in `TIME_LIMITS_S`), so no speed bonus. Eligible only if both lineups are non-empty.
