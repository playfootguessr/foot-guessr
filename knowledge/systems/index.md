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
* [Character system](character.md) - Shared skeleton and pose clips for every player; the CC0 mannequin body dressed by a kit shader.
* [Season 3D scenes](season-3d.md) - Seventeen animated three.js scenes, a bundled CC0 figure and the measured placement rules.
* [Career mode](career-mode.md) - Multi-season fictional career built on the One season engine.
* [Today's drill](daily-drill.md) - One 3D drill a day, the same for everyone, with its own streak and share line.
* [Pitch drills (playable 3D)](pitch-drills.md) - Interactive penalties, free kicks and dodging shots, one moment per career season, attributes and stats.
* [Career league, tactics and live match](career-league.md) - A simulated division each season, the tactics board, the live last matchday and jiggly stats.
* [Analytics (GoatCounter)](analytics.md) - track() sends only an event name.
* [Difficulty levels](difficulty.md) - Easy, normal, hard: pool, fee tolerance, photo hints, face crop.
* [Progress and localStorage](progress-storage.md) - The only persistence: daily results, streak, learned lessons, language, sound.
* [Reveal bottom sheet](reveal-sheet.md) - The shared answer reveal used by every round.
* [Sound and vibration feedback](sound-feedback.md) - Optional tones and haptics on lock-in.
* [Timer UI](timer-ui.md) - TimedRound and the countdown bar.
* [Timing and speed bonus](timing-and-speed-bonus.md) - Seconds per round type and the bonus formula.
* [Transfers mode](transfers-mode.md) - A separate 5-round game, not daily and not saved.
