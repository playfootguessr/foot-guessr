---
type: "Round Type"
title: "Round: which-final"
description: "Photo plus 4 match options."
resource: "../../src/rounds/WhichFinal.tsx"
tags: ["rounds"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Round: which-final

* Options: the match plus 3 from `plausibleMatches` (same competition and era first, see [Multiple-choice option builders](../systems/option-builders.md)).
* Score `scoreChoice`: 1000 or 0. Timer 14 s.
* Needs a photo whose subject is not `stadium` (a stadium cannot tell two finals apart).
