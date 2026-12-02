---
type: "Decision"
title: "Decision: Daily ignores difficulty"
description: "Everyone must get the same daily game."
resource: "../../src/lib/difficulty.ts"
tags: ["decisions"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Decision: Daily ignores difficulty

* Comment in `difficulty.ts`: daily games ignore difficulty. [CLAUDE.md, Transfers mode](../../CLAUDE.md#transfers-mode) says difficulty applies to Practice and Transfers, never Daily.
* Mechanism: [Difficulty levels](../systems/difficulty.md), [Daily picker](../systems/daily-picker.md).
