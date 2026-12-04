# decisions

Decisions recorded in CLAUDE.md or visible in the code.

* [Decision: no backend, no databases](no-backend.md) - All data is bundled JSON; only localStorage persists.
* [Decision: rooms without a connection](rooms-without-connection.md) - Rooms are a shared seed, not live rooms.
* [Decision: GoatCounter is the only network exception](goatcounter-only.md) - Anonymous analytics, event names only.
* [Decision: self-hosted fonts](self-hosted-fonts.md) - Poppins and Cairo are served from the site.
* [Decision: Daily ignores difficulty](daily-ignores-difficulty.md) - Everyone must get the same daily game.
* [Decision: relative asset paths](relative-asset-paths.md) - Data image paths go through asset().
* [Decision: speed bonus kept apart from accuracy](speed-bonus-separate.md) - RoundResult.score is accuracy only; bonus is separate.
* [Decision: vmThreads test pool](vmthreads-test-pool.md) - Default Vitest pools crash on Node 26.
* [Decision: photo licensing rules](photo-licensing.md) - Only Commons CC or public-domain images; credit on every reveal.
* [Decision: the 3D figure is a bundled CC0 model](cc0-figure-bundled-inline.md) - Inlined and parsed from memory, no network.
* [Decision: scene props follow the clip pose](scene-props-follow-the-clip-pose.md) - Measure bone heights, size props to them, undo overlays each frame.
