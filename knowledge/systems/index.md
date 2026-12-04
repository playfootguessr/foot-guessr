# systems

Cross-cutting modules: picker, rooms, progress, analytics, i18n, timer and more.

* [Daily picker](daily-picker.md) - Deterministic choice of the 5 daily questions.
* [Seeded RNG](seeded-rng.md) - FNV-1a hash, mulberry32 generator and shuffle.
* [Rooms (play with friends)](rooms.md) - A 5-character code seeds the daily picker.
* [No-backend policy test](no-backend-test.md) - The Vitest test that enforces no database, no network, localStorage only in progress.ts.
* [Interface languages (English and Arabic)](i18n-arabic.md) - t() lookup, Arabic table and the test that enforces translations.
* [Multiple-choice option builders](option-builders.md) - How plausible wrong answers are chosen.
* [Practice mode](practice-mode.md) - Endless random rounds with filters.
* [Leagues and recent focus](leagues.md) - Club to league mapping and the 2025-26 filter.
* [Learn mode](learn-mode.md) - Lessons of cards plus a short quiz.
* [Share text and challenge links](challenge-and-share.md) - Emoji summary and the #challenge fragment.
* [Season mode (One season)](season-mode.md) - Fictional one-season career story with 10 moments and 7 endings.
* [Season 3D scenes](season-3d.md) - Seventeen animated three.js scenes, a bundled CC0 figure and the measured placement rules.
* [Career mode](career-mode.md) - Multi-season fictional career built on the One season engine.
