---
type: "Module"
title: "App shell and views"
description: "App.tsx: the view switch, language, daily result saving and the home screen."
resource: "../../src/App.tsx"
tags: ["architecture"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-02T00:00:00Z"
---

# App shell and views

* `App` keeps a `view` state of `home | daily | results | practice | transfers | learn | room` and a `difficulty` state (`easy | normal | hard`, default `normal`).
* The daily set is built once per date key with `pickDaily(key, { matches, images })`; if it throws, an error state is shown ([Daily picker](../systems/daily-picker.md)).
* `finish()` converts round results to a `DayResult`, saves it through [Progress and localStorage](../systems/progress-storage.md) and fires `daily-finished` (and `returning-finished` if an earlier day exists) via [Analytics (GoatCounter)](../systems/analytics.md).
* Language: `progress.lang`, else Arabic when `navigator.language` starts with `ar`; sets `<html lang dir>` ([Interface languages (English and Arabic)](../systems/i18n-arabic.md)).
* Reads a `#challenge=` hash on load ([Share text and challenge links](../systems/challenge-and-share.md)).
* Difficulty is passed to Practice and Transfers only ([Decision: Daily ignores difficulty](../decisions/daily-ignores-difficulty.md)).
* Home mode cards are ordered Daily, Practice, Learn, Transfers (Transfers is last and has no NEW badge: the game focuses on scores and scorers).
* Home mode cards are ordered Career, Daily, Practice, Learn, Transfers (Transfers is last and has no NEW badge: the game focuses on scores and scorers).
