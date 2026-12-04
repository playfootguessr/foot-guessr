---
type: "Module"
title: "Rooms (play with friends)"
description: "A 5-character code seeds the daily picker."
resource: "../../src/lib/rooms.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Rooms (play with friends)

* Code length 5 from a 31-character alphabet without 0, O, 1, I, L. `parseRoomCode` uppercases and strips spaces and dashes.
* Seed is `room:<CODE>` (`roomSeed`) passed to `pickDaily`; UI in `src/Room.tsx` (stages choose, lobby, playing, done).
* Nothing is sent or saved. Analytics events: `room-created`, `room-joined`, `room-finished` (no code in them).
* See [Decision: rooms without a connection](../decisions/rooms-without-connection.md), [CLAUDE.md, Play with friends](../../CLAUDE.md#play-with-friends).
