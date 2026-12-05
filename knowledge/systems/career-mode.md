---
type: "System"
title: "Career mode"
description: "A multi-season fictional career from age 16 to retirement, built on the One season engine."
resource: "../../CLAUDE.md"
tags: ["systems", "career", "season"]
generated:
  by: "claude-code/claude-sonnet-5-5"
  at: "2026-12-04T00:00:00Z"
---

# Career mode

Summary of [CLAUDE.md, Career mode](../../CLAUDE.md); the source files (`src/lib/career.ts`, `src/data/career.json`, `src/Career.tsx`) are on `main`.

* Creation: position, origin, youth, entourage, childhood dream, first club, each with a random button. Choices set starting meters; the dream pays `dreamBonus` if fulfilled and costs `dreamPenalty` if not.
* A season is 4 scenarios for the life stage, picked by the seeded RNG; meters ease back to 50 between seasons; then the player stays or picks one of two fictional club offers.
* Saved after every season as `career` in the progress object, plus `careerStats` (plays, best score, badges, Panthéon of the 10 best), both only in `src/lib/progress.ts`.
* Modes: free (own seed, shareable as `#career=<seed>.<score>`), daily (seed from the date) and story (fixed seed). Nothing is sent; no accounts, shared leagues or shop.
* Each scenario may name a `scene3d` id from `src/season3d/scenes.ts`; see [Season 3D scenes](season-3d.md). A missing id leaves a blank card, so add the scene before the scenario.
* Money: each club spell has a contract (length 1 to 5 seasons, wage, signing bonus, optional release clause). `src/lib/career-money.ts` holds the pure rules (market value from rep, form, age, potential and contract years left; wage offers; negotiation odds; capital), `src/lib/career-moves.ts` the decisions (offers, bids, transfer request, refusing a sale, investments, "let my agent decide"), `src/CareerMoney.tsx` the screens. Tunable numbers are in `career.json` under `money`.
* A negotiation is at most 3 rounds: ask for a higher wage, a bonus, a longer deal or a release clause; the club accepts, counters with a small wage rise or walks away. Every roll is seeded by career seed, season, club and round, so daily, story and shared careers stay identical. Greed stacks (each earlier ask lowers the odds) and a greedy haggle or a money move to a lower club costs fans.
* Transfers: bids come from clubs within reach and below their budget; a club may push you out (refusing costs fans and form), a release clause lets any bidder pay it, and a transfer request may be granted or refused. A big fee raises fan hype and weighs on form.
* Capital: pay becomes cash after the agent's cut and living costs, never below zero. Between seasons one choice: personal coach (form), PR team (fans), property (safe), business, a risky venture (seeded, pays out once) or, from age 30, a stake in a former club. Net worth (cash plus investments) feeds the score line at one point per `perPoint` million, capped at `scoreCap`; the retirement report shows earnings, fees paid for you, best contract and final net worth.
* Careers saved before contracts existed load through `withMoney` (the club's standard contract, cash at 60% of the old earnings); corrupt money fields are replaced, never crash.
* Balance simulation in `career-money.test.ts`: balanced beats a pure money-maximiser, careful play beats random, a reckless investor never goes below zero.
* Balance is tested by simulation in `career.test.ts`; re-tune `career.json` and the test together.
* Every season has exactly one moment on the pitch (a playable penalty, free kick or dodging drill) whose result picks the outcome; the player card shows six attributes and the money strip, and the Stats tab a profile with season stats. See [Pitch drills](pitch-drills.md).

Each season is also played as a simulated league: see [Career league, tactics and live match](career-league.md). The league title now means finishing top of that table.
