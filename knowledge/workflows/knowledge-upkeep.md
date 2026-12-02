---
type: "Workflow"
title: "Knowledge base upkeep"
description: "How this OKF bundle is kept current."
resource: "../../scripts/okf/check.mjs"
tags: ["workflows"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Knowledge base upkeep

* Update the matching concept and `log.md` in the same change as code, architecture, data schema or business-logic changes.
* `npm run okf:check` runs the official validator in strict mode plus: resource paths exist, resource has no newer git commit than its concept, unique titles, every concept linked from an index.md.
* `scripts/okf/validate.py` is the unmodified official validator (Apache-2.0, needs PyYAML). Format: Open Knowledge Format v0.3.
