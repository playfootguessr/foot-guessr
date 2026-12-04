---
type: "Module"
title: "Difficulty levels"
description: "Easy, normal, hard: pool, fee tolerance, photo hints, face crop."
resource: "../../src/lib/difficulty.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Difficulty levels

* `matchesFor`: easy keeps match difficulty at most 2; hard keeps at least 2; normal keeps all. `transfersFor` is the same for transfers.
* `feeTolerance`: easy 3, normal 2, hard 1.5. `showPortraitHint`: false on hard.
* `faceCrop`: easy zooms 3.6 to 1.35, penalty 80; normal 4.8 to 1.55, penalty 100; hard 6 to 1.9, penalty 120 and greyscale. Step 3,000 ms.
* Applies to Practice and Transfers, never Daily ([Decision: Daily ignores difficulty](../decisions/daily-ignores-difficulty.md)).
