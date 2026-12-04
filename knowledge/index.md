---
okf_version: "0.3"
title: "Football Guessr knowledge base"
description: "Architecture, round types, systems, data schemas, workflows and decisions of the Football Guessr game, derived from the repo."
---

# Football Guessr knowledge base

Facts about this repo, linked to the source files. The project brief is [CLAUDE.md](../CLAUDE.md); this bundle does not repeat it. Format: Open Knowledge Format v0.3. Check it with `npm run okf:check`.

* [architecture](architecture/index.md) - Stack, file layout and the app shell.
* [rounds](rounds/index.md) - Every round type: what it does, scoring, timer, difficulty.
* [systems](systems/index.md) - Cross-cutting modules: picker, rooms, progress, analytics, i18n, timer and more.
* [data](data/index.md) - Schemas of the bundled JSON data files.
* [workflows](workflows/index.md) - Deploy, fact-checking, the privacy page and knowledge-base upkeep.
* [decisions](decisions/index.md) - Decisions recorded in CLAUDE.md or visible in the code.
