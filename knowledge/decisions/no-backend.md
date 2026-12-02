---
type: "Decision"
title: "Decision: no backend, no databases"
description: "All data is bundled JSON; only localStorage persists."
resource: "../../src/lib/no-backend.test.ts"
tags: ["decisions"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Decision: no backend, no databases

* Recorded in [CLAUDE.md, Stack](../../CLAUDE.md#stack). Enforced by [No-backend policy test](../systems/no-backend-test.md); persistence in [Progress and localStorage](../systems/progress-storage.md).
* One recorded exception: [Decision: GoatCounter is the only network exception](goatcounter-only.md).
