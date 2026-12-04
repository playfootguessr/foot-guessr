---
type: "Architecture"
title: "Stack and file layout"
description: "Tools used and where things live in the repo."
resource: "../../package.json"
tags: ["architecture"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Stack and file layout

Facts from `package.json` and `vite.config.ts`:

* Vite 8, React 19, TypeScript, Tailwind 4 (`@tailwindcss/vite`), Leaflet and react-leaflet for the map round. Runtime dependencies are only `leaflet`, `react`, `react-dom`, `react-leaflet`.
* Dev tools: Vitest (pool `vmThreads`), oxlint, Playwright (staging screenshots only).
* `vite.config.ts` sets `base: './'` so the build works in a subfolder; tests are `src/**/*.test.ts`.
* npm scripts: `dev`, `build` (runs `scripts/credits.mjs`, `tsc -b`, `vite build`), `lint`, `test`, `preview`, `verify`, `staging`, `staging:shots`, `okf:check`.

Layout:

* `src/*.tsx` screens (App, Game, Practice, Room, Learn, Transfers, Results), `src/timer.tsx`, `src/ui.tsx`, `src/types.ts`.
* `src/rounds/` match round components; `src/transfers/TransferRounds.tsx` transfer rounds.
* `src/lib/` pure logic with Vitest tests next to it.
* `src/data/` bundled JSON; `src/fonts/` self-hosted fonts; `public/` images, `privacy.html`, `og.png`.
* `scripts/` Node tools that may use the network; `knowledge/` this bundle.

See [App shell and views](app-shell.md), [Decision: no backend, no databases](../decisions/no-backend.md) and [CLAUDE.md, Stack](../../CLAUDE.md#stack).
