---
type: "Round Type"
title: "Round: order-these"
description: "Drag 4 matches into date order."
resource: "../../src/rounds/OrderThese.tsx"
tags: ["rounds"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Round: order-these

* Four matches with distinct dates are chosen by `buildQuestion` (`ORDER_COUNT = 4`).
* `scoreOrder`: 1000 divided by 4, so 250 per item in its correct position. Timer 30 s.
* Reveal headline lists the correct order of years.
