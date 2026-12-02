---
type: "Data Schema"
title: "Schema: images.json"
description: "Match photos, kept apart from matches."
resource: "../../src/data/images.json"
tags: ["data"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Schema: images.json

* Type `MatchImage`: `id`, `matchId`, `file`, `subject` (`stadium | crowd | trophy | lineup | action`), `sourceUrl`, `author`, `license`, optional `licenseUrl` and `caption` (caption shown on reveal only).
* `file` paths are rendered through `asset()` ([Decision: relative asset paths](../decisions/relative-asset-paths.md)). Credits are listed by [privacy.html generation](../workflows/privacy-page.md).
* Licence rules: [CLAUDE.md, Content data](../../CLAUDE.md#content-data).
