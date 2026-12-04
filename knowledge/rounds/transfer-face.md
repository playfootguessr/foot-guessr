---
type: "Round Type"
title: "Round: transfer-face"
description: "Identify a player from a tight, widening photo crop."
resource: "../../src/transfers/TransferRounds.tsx"
tags: ["rounds"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Round: transfer-face

* Six zoom stages, 3,000 ms each. `scoreFace`: 1000 minus penalty per stage shown, 0 if wrong. Penalty and crop by difficulty: easy 80, normal 100, hard 120 with a greyscale crop.
* Timer 18 s. Needs a photo in `player-images.json`; otherwise the session asks `transfer-club`.
* Details in [Difficulty levels](../systems/difficulty.md).
