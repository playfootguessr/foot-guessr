---
type: "Round Type"
title: "Round: who-scored"
description: "Match shown, pick the player who scored."
resource: "../../src/rounds/WhoScored.tsx"
tags: ["rounds"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Round: who-scored

* Correct answer: a random scorer of the match; 3 distractors who did not score in it, drawn from scorers and lineups of this and similar matches (`playerOptions` in `src/lib/options.ts`). The option set is seeded from the match id.
* Score `scoreChoice`: 1000 or 0. Timer 10 s. Eligible only if `scorers` is not empty.
* May show a context photo (`contextImage`, subjects stadium, crowd, trophy).
