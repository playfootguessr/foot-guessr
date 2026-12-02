---
type: "Module"
title: "Transfers mode"
description: "A separate 5-round game, not daily and not saved."
resource: "../../src/lib/transfers.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Transfers mode

* `pickTransferSession(rng, pool, 5, hasPhoto)` takes 5 distinct transfers and the types `transfer-fee` (twice), `transfer-club`, `transfer-face`, `transfer-player`, shuffled. Free transfers get `transfer-club` instead of fee; no photo means `transfer-club` instead of face.
* UI `src/Transfers.tsx`: focus screen (recent and league toggles; needs at least 8 distinct players to start), rounds wrapped in `TimedRound`, share button (`transfers-shared`).
* Data [Schema: transfers.json](../data/transfers-json.md); rounds [Round: transfer-fee](../rounds/transfer-fee.md), [Round: transfer-club](../rounds/transfer-club.md), [Round: transfer-player](../rounds/transfer-player.md), [Round: transfer-face](../rounds/transfer-face.md).
* See [CLAUDE.md, Transfers mode](../../CLAUDE.md#transfers-mode).
