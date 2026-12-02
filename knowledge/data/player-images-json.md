---
type: "Data Schema"
title: "Schema: player-images.json"
description: "Player portraits used by Transfers and Learn."
resource: "../../src/data/player-images.json"
tags: ["data"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Schema: player-images.json

* Type `PlayerImage`: `player`, `file`, `sourceUrl`, `author`, `license`, optional `licenseUrl`. Looked up by player name (`getPlayerImage`).
* Used for the face round, portraits next to transfer questions and the home banner.
