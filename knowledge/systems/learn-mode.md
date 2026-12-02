---
type: "Module"
title: "Learn mode"
description: "Lessons of cards plus a short quiz."
resource: "../../src/lib/learn.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Learn mode

* UI `src/Learn.tsx`; data [Schema: lessons.json](../data/lessons-json.md). No timer (no `TimedRound` in the file).
* `passMark(n) = ceil(2n/3)`; a lesson is learned when correct answers reach it. `App` saves ids in `progress.learned` ([Progress and localStorage](progress-storage.md)).
* `nextLesson` returns the first unlearned lesson, wrapping after the current one.
* See [CLAUDE.md, Learn mode](../../CLAUDE.md#learn-mode).
