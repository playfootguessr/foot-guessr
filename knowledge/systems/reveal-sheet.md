---
type: "Module"
title: "Reveal bottom sheet"
description: "The shared answer reveal used by every round."
resource: "../../src/rounds/shared.tsx"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Reveal bottom sheet

* `Reveal` is a fixed bottom sheet (with a 44-unit spacer above it) showing score out of 1000, verdict, score bar, speed-bonus line, a one-line green answer (`headline`, default the first match result), compact photo credit, and Next.
* Its `children` are ignored: the reveal shows the answer only, no explanation (recent commits).
* On mount it calls the timer `lock` and `lockInFeedback` ([Sound and vibration feedback](sound-feedback.md)).
* Score you can feel (`src/ScoreMoment.tsx`), once the points have counted up (720 ms): a 1000 flickers on two banks of floodlights and throws confetti in the team's kit colours (`src/data/kits.json`, decoration only; the match winner, or the club a player joined in Transfers); 900+ throws the kit confetti; a 0 brings in a linesman's waving offside flag from the end edge, above the photo so the answers stay visible. The speed bonus shows a stopwatch whose lid cracks open. All fixed layers above the page, opacity and transforms only, and plain fades with reduced motion.
* `PhotoCredit` shows author, licence and a Wikimedia Commons link, required for every photo ([CLAUDE.md, Content data](../../CLAUDE.md#content-data)).
