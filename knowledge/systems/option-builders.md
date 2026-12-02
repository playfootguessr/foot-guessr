---
type: "Module"
title: "Multiple-choice option builders"
description: "How plausible wrong answers are chosen."
resource: "../../src/lib/options.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Multiple-choice option builders

* `plausibleMatches` ranks other matches by similarity: same competition +3, same stage +1, plus up to 3 for closeness in year (`3 - |dy|/8`).
* `distinctVenues` keeps venues at least 1 km apart. `playerOptions` is described in [Round: who-scored](../rounds/who-scored.md).
* Transfer options are in `src/lib/transfers.ts` ([Round: transfer-club](../rounds/transfer-club.md), [Round: transfer-player](../rounds/transfer-player.md)).
