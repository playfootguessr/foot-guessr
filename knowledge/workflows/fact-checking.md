---
type: "Workflow"
title: "Fact-checking scripts"
description: "npm run verify against Wikipedia."
resource: "../../scripts/verify.mjs"
tags: ["workflows"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Fact-checking scripts

* `npm run verify` (or `-- matches`, `-- transfers`, `-- claims`) uses the network, which is why it lives in `scripts/`. Writes `scripts/verify-report.md` (git-ignored).
* `scripts/claims.mjs` exports `CLAIMS`: each has `where`, `claim`, `page` and regexes (`all`) that must match the article text; a failure means a human should look.
* `scripts/match-pages.json` lists the Wikipedia page of each verifiable match.
* Run after every data change; see [CLAUDE.md, Fact-checking (do not rely on a human skimming)](../../CLAUDE.md#fact-checking-do-not-rely-on-a-human-skimming).
