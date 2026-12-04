---
type: "Data Schema"
title: "Schema: transfers.json"
description: "One entry per transfer."
resource: "../../src/data/transfers.json"
tags: ["data"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Schema: transfers.json

* Type `Transfer`: `id`, `player`, `position` (`GK | DF | MF | FW`), `from`, `to`, `year`, `fee` (millions of euros, null = free), `feeNote`, `fact`, `difficulty` (1-3).
* Fees are reported figures; fee must be confirmable by `npm run verify -- transfers` ([Fact-checking scripts](../workflows/fact-checking.md)).
* See [CLAUDE.md, Transfers mode](../../CLAUDE.md#transfers-mode).
