---
type: "Decision"
title: "Decision: vmThreads test pool"
description: "Default Vitest pools crash on Node 26."
resource: "../../vite.config.ts"
tags: ["decisions"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Decision: vmThreads test pool

* Comment in `vite.config.ts` and [CLAUDE.md, Test before live](../../CLAUDE.md#test-before-live): threads and forks pools crash ("reading 'config'"); the vm pool works.
