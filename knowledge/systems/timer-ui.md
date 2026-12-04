---
type: "Module"
title: "Timer UI"
description: "TimedRound and the countdown bar."
resource: "../../src/timer.tsx"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Timer UI

* `TimedRound` records the start time when mounted, provides a context with `lock(score)`, and adds the bonus to the result it passes to `onComplete`. Key it by question for a fresh clock.
* The bar refreshes every 100 ms, is green above 50 percent left, amber above 20, red below, and pulses in the last 5 s.
* `lock` is called by the reveal ([Reveal bottom sheet](reveal-sheet.md)); it stores elapsed time once.
* With `limitMs === null` no bar renders and `lock` does nothing.

## Not verified

`timer.tsx` has no handler that ends a round at zero; only the bonus formula gives 0 past the limit.
* The bar drains with one CSS transform animation (`timer-drain`, colour steps green, amber, red at 50% and 80%), keyed by the start time; React only re-renders the seconds. It used to change its width every 100 ms, which looked jerky.
