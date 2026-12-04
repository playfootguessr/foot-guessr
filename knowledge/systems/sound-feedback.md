---
type: "Module"
title: "Sound and vibration feedback"
description: "Optional tones and haptics on lock-in."
resource: "../../src/lib/feedback.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Sound and vibration feedback

* Off unless `progress.feedback === true`. WebAudio tones (no audio files): two rising notes at 700+, one note above 0, two low notes at 0; `navigator.vibrate(15)`.
* Extra cues, all behind the same switch and still synthesised (no files, no network): a soft tick for each of the last 5 seconds of a timed round (`tickFeedback`, skipped under reduced motion), a rising fanfare on the results screen when the game earned a new badge (`celebrateFeedback`), otherwise a two-note chime when the streak is 2 days or more (`streakFeedback`).
