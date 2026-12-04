---
type: "Workflow"
title: "Fact-checking scripts"
description: "npm run verify against Wikipedia and Wikidata."
resource: "../../scripts/verify.mjs"
tags: ["workflows"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Fact-checking scripts

* `npm run verify` (or `-- matches`, `-- wikidata`, `-- transfers`, `-- claims`) uses the network, which is why it lives in `scripts/`.
* `wikidata` is the tabular cross-check: it finds each match's Wikidata item (CC0) by date and teams through the SPARQL endpoint and compares score, attendance, every goal (side, minute, scorer) and the structured `MATCH_CLAIMS`. Wikidata stores minutes within each half and caps stoppage time at the half's end; a one-minute difference, a missing minute and an attendance difference are warnings, a missing goal, a wrong side, a wrong scorer or a wrong score are failures. Wikidata can lag weeks behind (on 2026-12-04 the Champions League items stopped at matchday 4). Writes `scripts/verify-report.md` (git-ignored).
* `scripts/claims.mjs` exports `CLAIMS`: each has `where`, `claim`, `page` and regexes (`all`) that must match the article text; a failure means a human should look.
* `scripts/match-pages.json` lists the Wikipedia page of each verifiable match. The `matches` check reads goal minutes from `{{goal}}`, `{{golden goal}}` and `{{silver goal}}` templates, adding stoppage time to the minute (90+4 is 94); a finished-in-extra-time final needs those templates to carry every goal.
* Run after every data change; see [CLAUDE.md, Fact-checking (do not rely on a human skimming)](../../CLAUDE.md#fact-checking-do-not-rely-on-a-human-skimming).
