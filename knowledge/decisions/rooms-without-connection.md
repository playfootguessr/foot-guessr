---
type: "Decision"
title: "Decision: rooms without a connection"
description: "Rooms are a shared seed, not live rooms."
resource: "../../src/lib/rooms.ts"
tags: ["decisions"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Decision: rooms without a connection

* [CLAUDE.md, Play with friends](../../CLAUDE.md#play-with-friends): the owner chose this over live rooms. Nothing is sent, connected or saved, and the button must not share or send anything.
* Mechanism: [Rooms (play with friends)](../systems/rooms.md).
