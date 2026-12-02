---
type: "Module"
title: "Leagues and recent focus"
description: "Club to league mapping and the 2025-26 filter."
resource: "../../src/lib/leagues.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Leagues and recent focus

* `LEAGUES` (display order): Premier League, Ligue 1, Saudi Pro League, La Liga, Bundesliga, Serie A. Mapping from [Schema: clubs.json](../data/clubs-json.md).
* A transfer belongs to the leagues of both clubs. `isRecentTransfer`: year 2025 or later; `isRecentMatch`: date from `2025-07-01`.
* `hotFrom(now)` and `isHotMatch(match, now)` define the Practice "Hot now (last 4 months)" window: 4 calendar months back from the device date, no future dates.
