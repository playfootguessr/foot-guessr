import data from '../data/career.json'
import league from '../data/league.json'
import { createRng, hashSeed, shuffle } from './rng'
import type { Meters } from './season'

/**
 * The season as a simulation: the club plays a ten-team division, home and away (18 matchdays), split across the
 * season's moments. Every match is simulated from the two teams' strength: yours comes from the meters at that point
 * of the season, the coach's formation and the team's mentality. The last matchday is played live, with a half-time
 * team talk. Pure and seeded: the same career and the same choices give the same table.
 */

export type Formation = '4-3-3' | '4-4-2' | '4-2-3-1' | '3-5-2' | '5-3-2'
export type Style = 'attack' | 'balanced' | 'defend'
export type Tactic = { formation: Formation; style: Style }

type Spot = [x: number, y: number]
const BACK4: Spot[] = [[14, 26], [38, 22], [62, 22], [86, 26]]
/**
 * Spots on a vertical pitch (x across, y from your own goal, both 0 to 100); the first is the keeper.
 * `att` and `def` shift the goals scored and conceded; `fit` is how well the shape suits each position;
 * `you` is the player's own spot by position.
 */
export const FORMATIONS: { id: Formation; att: number; def: number; fit: Record<string, number>; you: Record<string, number>; spots: Spot[] }[] = [
  { id: '4-3-3', att: 3, def: -1, fit: { striker: 3, midfielder: 1, defender: 0 }, you: { striker: 9, midfielder: 6, defender: 2 },
    spots: [[50, 6], ...BACK4, [26, 48], [50, 44], [74, 48], [18, 74], [50, 80], [82, 74]] },
  { id: '4-4-2', att: 0, def: 2, fit: { striker: 2, midfielder: 0, defender: 2 }, you: { striker: 9, midfielder: 7, defender: 2 },
    spots: [[50, 6], ...BACK4, [12, 50], [38, 47], [62, 47], [88, 50], [38, 78], [62, 78]] },
  { id: '4-2-3-1', att: 1, def: 1, fit: { striker: 1, midfielder: 3, defender: 1 }, you: { striker: 10, midfielder: 8, defender: 3 },
    spots: [[50, 6], ...BACK4, [38, 40], [62, 40], [16, 62], [50, 60], [84, 62], [50, 82]] },
  { id: '3-5-2', att: 2, def: 0, fit: { striker: 1, midfielder: 3, defender: -1 }, you: { striker: 9, midfielder: 6, defender: 2 },
    spots: [[50, 6], [28, 22], [50, 19], [72, 22], [10, 50], [32, 45], [50, 42], [68, 45], [90, 50], [38, 78], [62, 78]] },
  { id: '5-3-2', att: -2, def: 4, fit: { striker: -1, midfielder: 0, defender: 3 }, you: { striker: 9, midfielder: 7, defender: 3 },
    spots: [[50, 6], [8, 32], [29, 22], [50, 19], [71, 22], [92, 32], [28, 50], [50, 46], [72, 50], [38, 78], [62, 78]] },
]
export const formationOf = (id: Formation | undefined) => FORMATIONS.find((f) => f.id === id) ?? FORMATIONS[0]

/** How each mentality scales the goals your team scores and concedes. Going for it suits a stronger team; sitting deep suits an underdog. */
export const STYLES: { id: Style; label: string; emoji: string; blurb: string; scored: number; conceded: number }[] = [
  { id: 'attack', label: 'Go for it', emoji: '🔥', blurb: 'More goals at both ends: good when you are the better side.', scored: 1.2, conceded: 1.15 },
  { id: 'balanced', label: 'Balanced', emoji: '⚖️', blurb: 'The coach’s usual plan.', scored: 1, conceded: 1 },
  { id: 'defend', label: 'Sit deep', emoji: '🧱', blurb: 'Fewer goals at both ends: an underdog’s plan.', scored: 0.78, conceded: 0.76 },
]
const styleOf = (id: Style | undefined) => STYLES.find((s) => s.id === id) ?? STYLES[1]

/** The shape that suits the position best, played balanced. */
export function defaultTactic(position: string): Tactic {
  const best = [...FORMATIONS].sort((a, b) => (b.fit[position] ?? 0) - (a.fit[position] ?? 0))[0]
  return { formation: best.id, style: 'balanced' }
}

export const TEAMS = 10
export const ROUNDS = (TEAMS - 1) * 2
export const divisionName = (tier: number) => league.divisions[Math.min(5, Math.max(1, tier)) - 1]

export type Team = { name: string; str: number; you: boolean; squad: string[] }
export type MatchEvent = { min: number; side: 0 | 1; kind: 'goal' | 'chance' | 'save' | 'post' | 'yellow'; who: string }
export type Match = { home: number; away: number; hg: number; ag: number; events: MatchEvent[] }
export type Row = { team: number; p: number; w: number; d: number; l: number; gf: number; ga: number; pts: number; form: ('W' | 'D' | 'L')[] }

/** The player's own name in match events. */
export const YOU = '@you'

/** Your team's strength: about 50 for an average season, plus the formation's fit for your position. */
export function yourStrength(m: Meters, position: string, tactic: Tactic) {
  return 50 + (m.form + m.fans + m.rep - 165) / 5 + (formationOf(tactic.formation).fit[position] ?? 0) * 0.8
}

/** The division for a season: your club, the other club of its level, and eight seeded rivals. */
export function divisionTeams(seed: string, season: number, clubId: string): Team[] {
  const club = data.clubs.find((c) => c.id === clubId) ?? data.clubs[0]
  const r = createRng(hashSeed(`${seed}:league:${season}`))
  const names = (n: number) => shuffle(league.surnames, r).slice(0, n)
  const other = data.clubs.find((c) => c.tier === club.tier && c.id !== club.id)
  const rivals = shuffle(league.rivals[club.tier - 1], r)
  const teams: Team[] = [
    { name: club.name, str: 0, you: true, squad: names(5) },
    ...(other ? [{ name: other.name, str: 55 + r() * 6, you: false, squad: names(4) }] : []),
    ...rivals.map((name, i) => ({ name, str: 46 + i * 1.9 + r() * 4, you: false, squad: names(4) })),
  ]
  return teams.slice(0, TEAMS)
}

/**
 * Who plays whom, round by round (the circle method), home and away. Team 0 (yours) meets the strongest rival on the
 * last day, so the season ends on a big game.
 */
export function fixtures(teams: readonly Team[]): [number, number][][] {
  const n = teams.length
  let slots = [...Array(n).keys()]
  const legs: [number, number][][] = []
  for (let r = 0; r < n - 1; r++) {
    legs.push(Array.from({ length: n / 2 }, (_, i) => {
      const a = slots[i], b = slots[n - 1 - i]
      return (r + i) % 2 === 0 ? [a, b] : [b, a]
    }))
    slots = [slots[0], slots[n - 1], ...slots.slice(1, n - 1)]
  }
  // the slot that meets slot 0 in the last round of the first half gets the strongest rival (it is also their last meeting)
  const pair = legs[n - 2].find((p) => p.includes(0))!
  const lastOpp = pair[0] === 0 ? pair[1] : pair[0]
  const strongest = teams.reduce((best, t, i) => (i > 0 && t.str > teams[best].str ? i : best), 1)
  const map = (x: number) => (x === lastOpp ? strongest : x === strongest ? lastOpp : x)
  const first = legs.map((round) => round.map(([a, b]) => [map(a), map(b)] as [number, number]))
  // second half: the same rounds with home and away swapped
  return [...first, ...first.map((round) => round.map(([a, b]) => [b, a] as [number, number]))]
}

function poisson(lambda: number, r: () => number) {
  const L = Math.exp(-lambda)
  let k = 0, p = 1
  do { k++; p *= r() } while (p > L && k < 12)
  return k - 1
}

/** Goals expected for team a against team b over a full match. */
const expected = (a: number, b: number, home: boolean) => 1.3 * Math.exp((a - b) / 18 + (home ? 0.12 : -0.05))

/** Your share of your team's goals, by position. */
const SHARE: Record<string, number> = { striker: 0.32, midfielder: 0.15, defender: 0.06 }

export type MatchContext = { position: string; form: number; tactic: Tactic; halftime?: Style }

/**
 * One match, half by half. The first half never depends on the half-time talk, so the live match can stop at the break,
 * ask, and carry on. Events (goals, chances, saves, the woodwork, cards) are placed on the minute.
 */
export function playMatch(key: string, teams: readonly Team[], home: number, away: number, ctx: MatchContext): Match {
  const events: MatchEvent[] = []
  let hg = 0, ag = 0
  for (const half of [0, 1]) {
    const r = createRng(hashSeed(`${key}:${home}-${away}:${half}`))
    const lam = [expected(teams[home].str, teams[away].str, true), expected(teams[away].str, teams[home].str, false)]
    const you = teams[home].you ? 0 : teams[away].you ? 1 : -1
    if (you >= 0) {
      const f = formationOf(ctx.tactic.formation)
      const st = styleOf(half === 1 && ctx.halftime ? ctx.halftime : ctx.tactic.style)
      lam[you] *= st.scored * (1 + f.att * 0.03)
      lam[1 - you] *= st.conceded * (1 - f.def * 0.03)
    }
    const at = () => half * 45 + 1 + Math.floor(r() * 45)
    for (const side of [0, 1] as const) {
      const team = teams[side === 0 ? home : away]
      const goals = poisson(lam[side] / 2, r)
      if (side === 0) hg += goals
      else ag += goals
      const share = team.you ? (SHARE[ctx.position] ?? 0.2) * (0.7 + ctx.form / 100) : 0
      for (let g = 0; g < goals; g++) events.push({ min: at(), side, kind: 'goal', who: r() < share ? YOU : team.squad[Math.floor(r() * team.squad.length)] })
      const chances = poisson(lam[side] * 1.1, r)
      for (let c = 0; c < chances; c++) {
        const x = r()
        events.push({ min: at(), side, kind: x < 0.5 ? 'chance' : x < 0.85 ? 'save' : 'post', who: team.you && r() < share * 1.5 ? YOU : team.squad[Math.floor(r() * team.squad.length)] })
      }
      if (r() < 0.45) events.push({ min: at(), side, kind: 'yellow', who: team.squad[Math.floor(r() * team.squad.length)] })
    }
  }
  events.sort((a, b) => a.min - b.min || (a.kind === 'goal' ? 1 : 0) - (b.kind === 'goal' ? 1 : 0))
  return { home, away, hg, ag, events }
}

/** Rounds covered once `done` of `of` moments are played: 4, 9, 13, then 18 (the last one live). */
export const roundsAfter = (done: number, of: number) => Math.floor((ROUNDS * done) / Math.max(1, of))

export type LeagueInput = {
  seed: string; season: number; clubId: string; position: string; tactic: Tactic
  /** Meters after each moment played so far: they set your team's strength for that stretch of matchdays. */
  chunks: readonly Meters[]
  /** Moments in the season. */
  of: number
  /** Leave the last matchday unplayed (it is about to be played live). */
  holdFinal?: boolean
  halftime?: Style
}
export type League = { name: string; teams: Team[]; rounds: [number, number][][]; results: Match[][]; table: Row[]; played: number }

export function leagueSeason(inp: LeagueInput): League {
  const club = data.clubs.find((c) => c.id === inp.clubId) ?? data.clubs[0]
  const teams = divisionTeams(inp.seed, inp.season, inp.clubId)
  const rounds = fixtures(teams)
  let played = Math.min(ROUNDS, roundsAfter(inp.chunks.length, inp.of))
  if (inp.holdFinal && played === ROUNDS) played--
  const results: Match[][] = []
  for (let r = 0; r < played; r++) {
    const m = inp.chunks[Math.min(inp.chunks.length - 1, Math.floor((r * inp.of) / ROUNDS))]
    teams[0].str = yourStrength(m, inp.position, inp.tactic)
    const ctx: MatchContext = { position: inp.position, form: m.form, tactic: inp.tactic, halftime: r === ROUNDS - 1 ? inp.halftime : undefined }
    results.push(rounds[r].map(([h, a]) => playMatch(`${inp.seed}:${inp.season}:${r}`, teams, h, a, ctx)))
  }
  return { name: divisionName(club.tier), teams, rounds, results, table: tableOf(teams.length, results), played }
}

/** The final matchday's game for your team, for the live view: the same match the table counts. */
export function keyMatch(inp: LeagueInput, halftime?: Style): Match {
  const lg = leagueSeason({ ...inp, holdFinal: true })
  const m = inp.chunks[inp.chunks.length - 1]
  lg.teams[0].str = yourStrength(m, inp.position, inp.tactic)
  const [h, a] = lg.rounds[ROUNDS - 1].find((p) => p.includes(0))!
  return playMatch(`${inp.seed}:${inp.season}:${ROUNDS - 1}`, lg.teams, h, a, { position: inp.position, form: m.form, tactic: inp.tactic, halftime })
}

export function tableOf(n: number, results: readonly Match[][]): Row[] {
  const rows: Row[] = Array.from({ length: n }, (_, team) => ({ team, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }))
  for (const round of results) for (const m of round) {
    const sides: [Row, number, number][] = [[rows[m.home], m.hg, m.ag], [rows[m.away], m.ag, m.hg]]
    for (const [row, f, a] of sides) {
      row.p++
      row.gf += f
      row.ga += a
      const res = f > a ? 'W' : f === a ? 'D' : 'L'
      row[res === 'W' ? 'w' : res === 'D' ? 'd' : 'l']++
      row.pts += res === 'W' ? 3 : res === 'D' ? 1 : 0
      row.form = [...row.form, res].slice(-5) as Row['form']
    }
  }
  return rows.sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.team - b.team)
}

/** Where your team stands (1 = top). */
export const positionOf = (table: readonly Row[]) => table.findIndex((r) => r.team === 0) + 1

/** What a season record keeps of the league. */
export type LeagueSummary = { name: string; pos: number; of: number; pts: number; w: number; d: number; l: number; gf: number; ga: number }
export function summary(lg: League): LeagueSummary {
  const row = lg.table.find((r) => r.team === 0)!
  return { name: lg.name, pos: positionOf(lg.table), of: lg.teams.length, pts: row.pts, w: row.w, d: row.d, l: row.l, gf: row.gf, ga: row.ga }
}
