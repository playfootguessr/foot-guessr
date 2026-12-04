---
type: "Module"
title: "Seeded RNG"
description: "FNV-1a hash, mulberry32 generator and shuffle."
resource: "../../src/lib/rng.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Seeded RNG

* `hashSeed` (FNV-1a, 32 bit), `createRng` (mulberry32, floats in [0,1)), `shuffle` (Fisher-Yates, returns a new array).
* Used by [Daily picker](daily-picker.md), option builders and Practice/Transfers (seeded with `Date.now()`).
