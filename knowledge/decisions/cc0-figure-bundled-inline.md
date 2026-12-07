---
type: "Decision"
title: "Decision: the 3D figure is a bundled CC0 model, parsed from memory"
description: "Quaternius CC0 figure inlined into the bundle instead of fetched."
resource: "../../CLAUDE.md"
tags: ["decisions", "season", "3d"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-06T00:00:00Z"
---

# Decision: the 3D figure is a bundled CC0 model, parsed from memory

* Why: hand-built jointed boxes looked too simple. The owner approved replacing them with a real animated figure (CC0, so no licence risk).
* How: inlined as base64 (`?inline`) and read with `GLTFLoader.parse`, because [CLAUDE.md, Stack](../../CLAUDE.md#stack) forbids `fetch`/XHR and `src/lib/no-backend.test.ts` enforces it.
* Cost: about 206 KB gzipped, loaded only with the lazy 3D chunk. Open question for the owner: show the live 3D cover on the desktop home card or the poster only.
* Credit: CC0 needs none, but a "3D character" section crediting Quaternius is on the generated privacy page (`scripts/credits.mjs`, live since 2026-12-03).
* 2026-12-06: the owner tried a code-built low-poly figure, then chose this mannequin again (plain face). Its own clips are no longer used: our pose clips drive its bones ([Character system](../systems/character.md)), so it also plays the pitch drills and every keeper save.
* Related: [Season 3D scenes](../systems/season-3d.md).
