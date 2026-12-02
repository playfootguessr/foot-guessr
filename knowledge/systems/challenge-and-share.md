---
type: "Module"
title: "Share text and challenge links"
description: "Emoji summary and the #challenge fragment."
resource: "../../src/lib/challenge.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Share text and challenge links

* `challengeUrl` builds `<base>#challenge=<day>.<total>`; `parseChallenge` accepts only a well-formed, possible score (total at most 5 x 1100). The fragment is never sent to a server.
* `src/lib/share.ts`: squares are green at 700+, yellow at 300-699, red below; the text shows a streak line from 2 days.
* Events `share-clicked`, `challenge-clicked`, `challenge-opened` ([Analytics (GoatCounter)](analytics.md)). See [CLAUDE.md, Challenge link, deploy and public pages](../../CLAUDE.md#challenge-link-deploy-and-public-pages).
