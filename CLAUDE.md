# Football Guessr — Project Brief

A daily browser game in the spirit of TimeGuessr, focused on **iconic football matches** (World Cup, European Cup / Champions League, Euro, AFCON and Copa América finals, plus a few legendary non-final games). Unlike TimeGuessr, rounds **vary in format**. Map-and-year is only one of several question types.

## Stack
- Vite + React + TypeScript
- Tailwind CSS for styling
- Leaflet + OpenStreetMap tiles for the map round (free, no API key)
- No backend in phase 1: all content lives in local JSON, and progress/streaks go in localStorage
- Mobile-first layout (most players will be on phones), works on desktop too
- **No databases, ever.** All game data is bundled JSON loaded into memory in the browser. The only persistence allowed is `localStorage`, and only inside `src/lib/progress.ts` (daily result and streak). No IndexedDB, no sessionStorage, no `fetch`/XHR/WebSocket calls, no backend. `src/lib/no-backend.test.ts` enforces this.
- **One exception: anonymous analytics.** GoatCounter (script tag in `index.html`, account `footballguessr`). The game calls it only through `track()` in `src/lib/analytics.ts`, sending an event name and nothing else. No other network calls or trackers. Keep the privacy text in `scripts/credits.mjs` accurate when events change.

## Languages
The interface is English or Arabic (`src/lib/i18n.ts`, Arabic in `src/lib/ar.ts`), switched from the home page and saved as `lang` in the progress object. Wrap every new interface sentence in `t('English sentence')` and add its Arabic: `src/lib/i18n.test.ts` fails otherwise. Match data, names, lessons and fun facts stay in English. Use `start`/`end` classes, not `left`/`right`.

## Content data

### `src/data/matches.json`: one entry per match
```json
{
  "id": "wc-2010-final",
  "competition": "FIFA World Cup",
  "stage": "Final",
  "date": "2010-07-11",
  "year": 2010,
  "home": "Netherlands",
  "away": "Spain",
  "score": { "home": 0, "away": 1 },
  "afterExtraTime": true,
  "penalties": null,
  "winner": "Spain",
  "scorers": [{ "player": "Andrés Iniesta", "team": "Spain", "minute": 116 }],
  "venue": "Soccer City",
  "city": "Johannesburg",
  "country": "South Africa",
  "lat": -26.2347,
  "lng": 27.9826,
  "attendance": null,
  "lineups": { "home": [], "away": [] },
  "difficulty": 1,
  "funFact": ""
}
```
- `difficulty`: 1 = famous, 2 = known to fans, 3 = deep cut
- Fill `attendance`, `lineups` and `funFact` from reliable sources (Wikipedia match pages, FIFA/UEFA/CAF sites). Leave a value `null` rather than guess.

### `src/data/images.json`: photos, kept separate from matches
```json
{
  "id": "img-001",
  "matchId": "wc-2010-final",
  "file": "/images/img-001.jpg",
  "subject": "stadium | crowd | trophy | lineup | action",
  "sourceUrl": "https://commons.wikimedia.org/wiki/File:...",
  "author": "",
  "license": "CC BY-SA 4.0"
}
```
**Image rules:**
- Only use Wikimedia Commons images with a CC or public-domain licence, or public-domain archive photos.
- Never use Getty, Reuters, AP, PA or other agency images.
- Every image must show its credit (author + licence + link) in the round's reveal screen.

## Round types
Each round type is its own component sharing a common interface: `render(question) → onAnswer(answer) → score (0–1000) → reveal`.

| Type | Needs photo | How it plays | Scoring |
|---|---|---|---|
| `map-year` | yes | Pin the venue on a map + year slider (1900–2026) | Up to 500 for distance (decays to 0 at ~2,500 km) + up to 500 for year (0 at 30+ years off) |
| `which-final` | yes | Photo + 4 match options | 1000 or 0 |
| `name-stadium` | yes | Photo + 4 stadium options | 1000 or 0 |
| `who-scored` | no | Match shown, 4 player options | 1000 or 0 |
| `guess-score` | no | Enter home/away score | 1000 exact, 600 correct result, 300 one goal off total, else 0 |
| `guess-number` | no | Attendance or winning-goal minute via slider | Scaled by % error |
| `order-these` | no | Drag 4 matches into chronological order | 250 per item in correct position |
| `lineup-reveal` | no | Starting XI revealed one name every few seconds; guess the match from 4 options | 1000 minus 80 per name revealed |

Wrong options in multiple-choice rounds should be plausible: same competition or same era where possible.

## Game modes
- **Daily**: 5 rounds, same for everyone, chosen deterministically from the date (seeded RNG). Rules: no round type repeats, at most one difficulty-1 match, at most 3 photo rounds (text rounds like who-scored also show a context photo of the match when one exists).
- **Practice**: endless random rounds, with optional filters by competition and round type.

## Timer and speed bonus
Every question has a countdown (`src/lib/timing.ts` has the seconds per round type; `lineup-reveal` has none because it already rewards speed). The clock starts when the question appears and stops when the answer is locked in. A correct answer earns up to **+100** speed bonus, linear from instant to the time limit, scaled by accuracy, and never for a wrong answer. Running out of time costs nothing: the bonus is just 0. `RoundResult.score` stays accuracy only (0–1000) and `bonus` is separate, so a round is worth up to 1,100 and a daily game up to 5,500. Squares and colours use accuracy only. Learn mode has no timer.

## Learn mode
For people with no football background: 10 short lessons in `src/data/lessons.json` (cards, then 3–4 quick questions with explanations). Finishing a lesson with two thirds right marks it learned, saved as `learned` in the progress object in `src/lib/progress.ts` (the only place allowed to use localStorage). Adding a lesson needs no code.

## End screen
- Total score out of 5,500 (5,000 accuracy + up to 500 speed bonus), a per-round breakdown, and the fun fact for each match
- Share button that copies a short emoji summary + link (WhatsApp-friendly), e.g. `Football Guessr #42 · 3,870/5,500 🟩🟨🟩🟥🟩`
- Daily streak tracking (localStorage)

## Challenge link, deploy and public pages
- The share text carries the streak (from 2 days). "Challenge a friend" copies a link with `#challenge=<day>.<total>` (`src/lib/challenge.ts`).

## Play with friends
The home button opens a room (`src/Room.tsx`): a 5-character code (`src/lib/rooms.ts`) seeds the daily picker, so everyone typing the same code gets the same 5 questions on their own phone. Everyone plays for themselves and compares scores in person or in chat. Nothing is sent, connected or saved (the owner chose this over live rooms), and the button must not share or send anything.
- Live at https://playfootguessr.github.io/foot-guessr/ (repo `playfootguessr/foot-guessr`, public). A push to `main` tests, builds and deploys through `.github/workflows/deploy.yml`. Paths must stay relative: render data image paths through `asset()` in `src/lib/asset.ts`.
- `public/privacy.html` (privacy note and photo credits) is generated by `scripts/credits.mjs` on every build. Update its text if analytics or ads are added. The link preview is `public/og.png`.
- Never commit marketing notes or the launch plan here; they live in the private marketing repo.

## Career mode
A multi-season fictional story (age 16 to retirement) on top of the One season engine: `src/lib/career.ts` (pure, tested), data in `src/data/career.json`, UI in `src/Career.tsx`, opened from the One season intro.
- Creation: position, origin, youth, entourage, childhood dream, first club (each step has a random button). Choices set starting meters, an agent earns more money, and the dream pays `dreamBonus` if fulfilled and costs `dreamPenalty` if not.
- A season is 4 scenarios for the player's life stage (`stages`), picked by the seeded RNG. Meters ease back to 50 between seasons, then the player stays or picks one of two club offers. Fictional clubs only.
- Saved after every season as `career` in the progress object, plus `careerStats` (plays, best score, badges, Panthéon of the 10 best). Both live in `src/lib/progress.ts`.
- Modes: free (own seed, shareable as `#career=<seed>.<score>`), daily (seed from the date, the same creation for everyone) and story (fixed seed, score to beat computed from perfect play). Nothing is sent: no accounts, no shared leagues, no shop.
- Money: every club spell has a contract (`Contract`: length, wage, signing bonus, optional release clause). Contracts run out, so the player renews, leaves on a free transfer or is sold. Pure rules in `src/lib/career-money.ts` (market value, wage offers, negotiation odds, capital; numbers in `career.json` under `money`) and `src/lib/career-moves.ts` (offers, bids, transfer request, refusing a sale, investments, "let my agent decide"). UI in `src/CareerMoney.tsx`. Negotiation is at most 3 rounds, seeded by career seed, season, club and round, so daily, story and shared careers stay identical. Earnings become net worth after the agent's cut and living costs (never below zero); net worth, not raw earnings, feeds the score line (`perPoint`, capped at `scoreCap`). Careers saved before contracts load through `withMoney` with defaults.
- Balance is tested by simulation in `career.test.ts` and `career-money.test.ts`: careful play beats random play, a pure money-maximiser does not beat a balanced career, money is capped so it cannot buy a legend, and a reckless investor never ends below zero. Re-tune `career.json` and the tests together.
- Adding a scenario is data only: `stages`, optional `scene3d` (an id from `src/season3d/scenes.ts`), 2 to 3 options. A knowledge scenario needs its claim in `scripts/claims.mjs`.
- Events `career-finished` and `career-shared` are covered by the privacy text in `scripts/credits.mjs`.
- Pitch moments: every season has one playable 3D drill (penalties, free kicks or dodging shots; a scenario with `play`, its 3 options are the outcomes best first). Rules in `src/lib/pitch.ts` (pure, tested), scene in `src/pitch/`, feel numbers (speed, acceleration, dead zone, camera follow) in `src/data/pitch-feel.json`. Attributes, bio and season stats in `src/lib/career-attrs.ts`. Nothing passes through anything on the pitch. See `knowledge/systems/pitch-drills.md`.
- League and tactics: every season is a simulated ten-team division (`src/lib/career-league.ts`, pure and seeded; names in `src/data/league.json`). Pre-season tactics board (formation and mentality), results and table after each moment, the last matchday played live with a half-time team talk (`src/CareerLeague.tsx`). The league title is finishing top. Changing stats count and jiggle (`src/Jiggle.tsx`). See `knowledge/systems/career-league.md`.

## Today's drill
One 3D drill a day (penalties, dodge the shots, free kicks in turn), the same for everyone: `src/lib/daily-drill.ts` (pure, tested), `src/DailyDrill.tsx`, a Home card, `drills` in the progress object with its own streak, events `drill-daily-finished` and `drill-daily-shared`.

## Real Madrid & Barcelona
`matches.json` includes the Champions League/European Cup finals and El Clásicos these clubs played in. Practice has a "Real Madrid & Barcelona" filter. Matches without a lineup (`lineups` empty) are skipped by `lineup-reveal`.

## Transfers mode
A separate 5-round game (not daily, not saved), driven by `src/data/transfers.json`:
```json
{ "id": "neymar-psg-2017", "player": "Neymar", "position": "FW", "from": "Barcelona", "to": "Paris Saint-Germain",
  "year": 2017, "fee": 222, "feeNote": "Release clause, paid in full", "fact": "", "difficulty": 1 }
```
- `fee` is the reported fee in millions of euros (`null` = free transfer). Fees are reported figures and vary by source; say so in `feeNote` when they do.
- Round types: `transfer-fee` (log-scale slider, 0 points at double or half the real fee), `transfer-club` (4 clubs), `transfer-player` (4 players). Logic in `src/lib/transfers.ts`, UI in `src/transfers/`.
- Round types also include `transfer-face` (tight crop of a player photo, 4 names). Difficulty (easy/normal/hard) changes the pool, fee scoring and photo hints, and applies to Practice and Transfers, never to Daily.
- No salaries or contract terms yet: no reliable open source for them.

## Recent focus (2025–26)
Trending leagues: Premier League, Ligue 1, Saudi Pro League, La Liga, Bundesliga, Serie A. `src/data/clubs.json` maps each club to its league, and a transfer belongs to the leagues of both clubs. Transfers has a focus screen (recent 2025–26 plus league filters) and Practice has a "Recent (2025–26)" filter (`src/lib/leagues.ts`). Recent matches and transfers were checked against Wikipedia. Fees converted from £ use about 1.16 €/£, so they are approximate. Keep adding each new season's finals and headline transfers the same way.

## Build order
1. Scaffold the project, data loading, the round interface and a seeded daily picker.
2. Build the text-only rounds first (`who-scored`, `guess-score`, `order-these`, `guess-number`, `lineup-reveal`). They need no images.
3. Seed `matches.json` with 30 iconic matches across all five competitions, sourced and verified.
4. Add the photo rounds (`map-year`, `which-final`, `name-stadium`) and collect 20+ Commons images with full credits.
5. End screen, share text, streaks, polish and mobile testing.

## Fact-checking (do not rely on a human skimming)
`npm run verify` (or `-- matches`, `-- transfers`, `-- claims`) checks the bundled data against Wikipedia and writes `scripts/verify-report.md`:
- **matches**: score, attendance and goal minutes of every match that has a Wikipedia page (`scripts/match-pages.json`) must agree. A disagreement is a failure and exits with code 1.
- **transfers**: the fee must appear in the player's article (or on the page named in `ALT` in `scripts/verify.mjs`). A transfer whose fee cannot be confirmed anywhere should be removed, not guessed.
- **wikidata**: the tabular cross-check. Each match is looked up on Wikidata (CC0, SPARQL) by date and teams; score, attendance, every goal and scorer must agree. Use it for matches without a Wikipedia match page, and put their fun facts in `MATCH_CLAIMS` (a test on the goal list). A match Wikidata does not have yet is left out, not guessed. football-data.co.uk is off limits (its terms forbid this use).
- **claims**: every factual statement in the lessons, fun facts and transfer notes is listed in `scripts/claims.mjs` with a page and patterns it must match. When adding a lesson or fun fact, add its claims too.
Run it after every data change. The script lives in `/scripts` because it uses the network; the game in `/src` never does.

## Conventions
- Keep game logic (scoring, daily picker) in pure functions under `src/lib/` with unit tests (Vitest).
- Content is data, not code: adding a match or image should never require touching components.

## Test before live
Every change is built on a branch, never straight on `main`. Run `npm run staging` (tests, build, then the production build served at http://localhost:4173/), then `npm run staging:shots` (Playwright screenshots into the git-ignored `staging-shots/`), review the screenshots and show them to the owner. Only after the owner approves is anything pushed or merged to `main` (a push deploys). Playwright is a devDependency used by that script only; the game itself still has no backend and no test hooks. `npm test` uses the `vmThreads` pool in `vite.config.ts` because the default pools crash on Node 26.

## Knowledge base (OKF)
`knowledge/` is an Open Knowledge Format v0.3 bundle (architecture, rounds, systems, data schemas, workflows, decisions), derived from the code and linked to source files. It does not repeat this file.
- Read `knowledge/index.md` before significant changes.
- In the same change as any code, architecture, data schema or business-logic change, update the matching concept and add a line to its `log.md` (newest date first).
- Run `npm run okf:check` (official validator in strict mode, resource paths, staleness, duplicate titles, unlinked concepts). It needs Python and `pip install pyyaml`.
- `.claude/settings.json` has a non-blocking hook (`scripts/okf/hook.mjs`) that reminds you which concept to update after edits in `src/` or `scripts/`, and runs the check after edits in `knowledge/`.
