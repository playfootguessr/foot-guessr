---
type: "Workflow"
title: "Test before live"
description: "Branch, staging build, screenshots, owner approval."
resource: "../../scripts/staging-shots.mjs"
tags: ["workflows"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Test before live

* `npm run staging`: `npm test`, `npm run build`, then `vite preview` at http://localhost:4173/. `npm run staging:shots` runs Playwright (serving `dist/` if nothing listens) and writes screenshots to the git-ignored `staging-shots/`.
* Tests use pool `vmThreads` ([Decision: vmThreads test pool](../decisions/vmthreads-test-pool.md)).
* Process rules (never push before owner approval): [CLAUDE.md, Test before live](../../CLAUDE.md#test-before-live).
