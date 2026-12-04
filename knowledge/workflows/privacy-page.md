---
type: "Workflow"
title: "privacy.html generation"
description: "scripts/credits.mjs writes public/privacy.html on every build."
resource: "../../scripts/credits.mjs"
tags: ["workflows"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-04T00:00:00Z"
---

# privacy.html generation

* Reads `images.json` and `player-images.json`, de-duplicates by file, and writes the privacy note plus a photo credit list.
* The privacy text names the analytics counted. Keep it accurate when [Analytics (GoatCounter)](../systems/analytics.md) events change.
* Also writes a "3D character" section crediting the CC0 Quaternius figure used by [Season 3D scenes](../systems/season-3d.md).
