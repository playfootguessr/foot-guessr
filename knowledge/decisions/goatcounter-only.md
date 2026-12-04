---
type: "Decision"
title: "Decision: GoatCounter is the only network exception"
description: "Anonymous analytics, event names only."
resource: "../../src/lib/analytics.ts"
tags: ["decisions"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Decision: GoatCounter is the only network exception

* [CLAUDE.md, Stack](../../CLAUDE.md#stack): script tag in `index.html`, calls only through `track()`, no other trackers. The privacy text must stay accurate.
* Mechanism: [Analytics (GoatCounter)](../systems/analytics.md).
