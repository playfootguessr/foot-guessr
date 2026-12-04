---
type: "Round Type"
title: "Round: guess-score"
description: "Enter the home and away score."
resource: "../../src/rounds/GuessScore.tsx"
tags: ["rounds"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Round: guess-score

* Default guess 1-1. `scoreGuessScore`: 1000 exact; 600 correct result (win, draw, loss); 300 if the total goals is one off; else 0.
* The score compared is the final score the player sees (after extra time, before penalties). Timer 15 s. May show a context photo.
