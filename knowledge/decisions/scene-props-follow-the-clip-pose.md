---
type: "Decision"
title: "Decision: scene props follow the clip pose"
description: "Size furniture from measured bone heights; never bend the animation to fit a prop."
resource: "../../CLAUDE.md"
tags: ["decisions", "season", "3d"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-04T00:00:00Z"
---

# Decision: scene props follow the clip pose

* Why: the preseason bench was reported as clipping after several visual tweaks. The cause was a seat front edge ahead of the calves and bone overlays that accumulated frame after frame, not one wrong height. Guessing heights and bending the pose to fit hid the real bug.
* Rule: measure the hips, seat-contact and foot positions from the clip at the time shown (`actor.bone(name).getWorldPosition()`), then place or size the prop. The numbers are in [Season 3D scenes](../systems/season-3d.md).
* Rule: fix the root cause (a height, an offset, a rotation sign, an unreset value), not one frame.
* Rule: bone adjustments go through `actor.overlay()` so they are undone every frame.
* Check: print the numbers, assert limb segments against prop boxes, view a side close-up, and render start, middle and end of the loop at desk and phone sizes.
