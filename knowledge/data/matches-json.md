---
type: "Data Schema"
title: "Schema: matches.json"
description: "One entry per match."
resource: "../../src/data/matches.json"
tags: ["data"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Schema: matches.json

* Type `Match` in `src/types.ts`: `id`, `competition`, `stage`, `date`, `year`, `home`, `away`, `score{home,away}`, `afterExtraTime`, `penalties` (or null), `winner` (or null), `scorers[{player,team,minute}]`, `venue`, `city`, `country`, `lat`, `lng`, `attendance` (or null), `lineups{home[],away[]}`, `difficulty` (1, 2 or 3), `funFact`.
* Loaded and indexed in `src/lib/data.ts` (`getMatch` throws on an unknown id).
* Checked against Wikipedia by [Fact-checking scripts](../workflows/fact-checking.md) using `scripts/match-pages.json`.
* Field meanings and sourcing rule: [CLAUDE.md, Content data](../../CLAUDE.md#content-data).
* The 2026-27 Champions League league-phase matches have no Wikipedia match page, so they are not in `match-pages.json`; `npm run verify -- wikidata` checks their score, attendance, every goal and scorer against their Wikidata items, and `MATCH_CLAIMS` in `scripts/claims.mjs` tests their fun facts on the same goal list. Matches Wikidata does not have yet are left out.
