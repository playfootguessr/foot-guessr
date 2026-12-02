---
type: "Round Type"
title: "Round: transfer-fee"
description: "Guess a transfer fee with a log-like slider."
resource: "../../src/transfers/TransferRounds.tsx"
tags: ["rounds"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Round: transfer-fee

* Slider position 0-1000 maps quadratically to a fee of 0-250 million euros (`feeFromSlider`, `MAX_FEE = 250`).
* `scoreFee(guess, actual, tolerance)` works on the ratio of `guess + 5` to `actual + 5`: 1000 at equal, 0 at tolerance times or 1/tolerance. Tolerance by difficulty: easy 3, normal 2, hard 1.5 ([Difficulty levels](../systems/difficulty.md)).
* Timer 15 s. Free transfers (fee null) are never asked this round; the session builder swaps in `transfer-club`.
* See [Transfers mode](../systems/transfers-mode.md).
