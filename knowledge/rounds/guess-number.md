---
type: "Round Type"
title: "Round: guess-number"
description: "Slider for attendance or the winning-goal minute."
resource: "../../src/rounds/GuessNumber.tsx"
tags: ["rounds"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Round: guess-number

* Target from `numberTarget` (`src/lib/numberTarget.ts`): minute (slider 1-120, only if every winning-team goal is recorded) or attendance (0-150,000, step 500, only if not null). If both exist, chosen by the rng at 50 percent.
* `scoreNumber`: linear in percentage error, 1000 at 0 percent, 0 at 35 percent or more.
* Timer 15 s. May show a context photo.
