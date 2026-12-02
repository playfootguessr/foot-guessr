---
type: "Decision"
title: "Decision: self-hosted fonts"
description: "Poppins and Cairo are served from the site."
resource: "../../src/fonts"
tags: ["decisions"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Decision: self-hosted fonts

* Fonts are woff2 files in `src/fonts/` declared with `@font-face` in `src/index.css`. The generated privacy page states that no font service is contacted.
* Poppins and Cairo, SIL Open Font License (as stated in the privacy page).

## Not verified

The reason for the choice is not written in CLAUDE.md or the code.
