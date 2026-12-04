---
type: "Data Schema"
title: "Schema: lessons.json"
description: "Learn mode lessons."
resource: "../../src/data/lessons.json"
tags: ["data"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Schema: lessons.json

* Type `Lesson`: `id`, `title`, `emoji`, `summary`, `cards[{heading,text,player?}]`, `quiz[{q,options,answer,explain}]` (`answer` is an option index).
* Adding a lesson needs no code, but its factual claims belong in `scripts/claims.mjs` ([Fact-checking scripts](../workflows/fact-checking.md)). Used by [Learn mode](../systems/learn-mode.md).
