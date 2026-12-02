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
* On mount it calls the timer `lock` and `lockInFeedback` ([Sound and vibration feedback](sound-feedback.md)); confetti at 900+.
* `PhotoCredit` shows author, licence and a Wikimedia Commons link, required for every photo ([CLAUDE.md, Content data](../../CLAUDE.md#content-data)).
