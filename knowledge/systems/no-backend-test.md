---
type: "Test"
title: "No-backend policy test"
description: "The Vitest test that enforces no database, no network, localStorage only in progress.ts."
resource: "../../src/lib/no-backend.test.ts"
tags: ["systems"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# No-backend policy test

* Scans non-test `.ts`/`.tsx` in `src/` and fails on: `indexedDB`, `sessionStorage`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon`, `document.cookie`, and names such as firebase, supabase, mongodb, sqlite, dexie, localforage, idb.
* Asserts `localStorage` appears only in `lib/progress.ts`.
* Asserts `package.json` has no database or backend dependencies (pg, redis, prisma, express and similar).
* See [Decision: no backend, no databases](../decisions/no-backend.md).
