---
type: "Round Type"
title: "Round: map-year"
description: "Pin the venue on a map and set the year."
resource: "../../src/rounds/MapYear.tsx"
tags: ["rounds"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# Round: map-year

* Photo shown big for 3 s (`LOOK_MS`), then the map opens; year slider 1900-2026, default 1970.
* Score `scoreMapYear(km, yearGuess, actualYear)`: up to 500 for distance (0 at 2,500 km, great-circle `haversineKm`) plus up to 500 for year (0 at 30+ years off), rounded.
* Timer: 35 s. Needs a photo of any subject (`imagesFor` in `src/lib/daily.ts`).
* Reveal shows photo credit ([Reveal bottom sheet](../systems/reveal-sheet.md)).
