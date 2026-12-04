import type { Drill, DrillResult } from './pitch'
import { createRng, hashSeed } from './rng'

/**
 * The footballer's attributes (pace, shooting, dribbling, free kicks, composure, physical), 20 to 99 like a game card.
 * They are worked out from the career, never stored: position, potential, age, the meters, and how the player did on the
 * pitch (the drill record). Shooting, free kicks and dribbling then feed back into the drills.
 */
export type AttrKey = 'pace' | 'shooting' | 'dribbling' | 'freekicks' | 'composure' | 'physical'
export type Attrs = Record<AttrKey, number>
export const ATTRS: { key: AttrKey; label: string; short: string }[] = [
  { key: 'pace', label: 'Pace', short: 'PAC' },
  { key: 'shooting', label: 'Shooting', short: 'SHO' },
  { key: 'dribbling', label: 'Dribbling', short: 'DRI' },
  { key: 'freekicks', label: 'Free kicks', short: 'FK' },
  { key: 'composure', label: 'Composure', short: 'COM' },
  { key: 'physical', label: 'Physical', short: 'PHY' },
]
/** Goals (or defenders beaten) and attempts, per drill, over the whole career. */
export type DrillRecord = Partial<Record<Drill, { made: number; of: number }>>

const BASE: Record<string, Attrs> = {
  striker: { pace: 70, shooting: 72, dribbling: 66, freekicks: 58, composure: 60, physical: 62 },
  midfielder: { pace: 64, shooting: 62, dribbling: 70, freekicks: 67, composure: 64, physical: 62 },
  defender: { pace: 62, shooting: 48, dribbling: 54, freekicks: 50, composure: 62, physical: 74 },
}
/** Which attribute each drill trains and relies on. */
export const DRILL_ATTR: Record<Drill, AttrKey> = { penalty: 'shooting', freekick: 'freekicks', dribble: 'dribbling' }

export type AttrInput = { position: string; age: number; potential: number; meters: { form: number; fans: number; rep: number }; drills?: DrillRecord }

export function attributes(p: AttrInput): Attrs {
  const b = BASE[p.position] ?? BASE.striker
  // Technique grows until about 24; pace fades after 28; strength peaks around 27 and goes after 32.
  const young = Math.max(0, 22 - p.age) * (3.2 - p.potential * 0.35)
  const fade = Math.max(0, p.age - 28) * 2.6
  const phys = Math.max(0, 19 - p.age) * 3 + Math.max(0, p.age - 32) * 2.2
  const formK = (p.meters.form - 50) * 0.22
  const calm = (p.meters.rep - 50) * 0.3
  const record = (d: Drill) => {
    const r = p.drills?.[d]
    if (!r || r.of === 0) return 0
    return (r.made / r.of - 0.5) * 18 * Math.min(1, r.of / 9)
  }
  const pot = (p.potential - 3) * 2.5
  const clampA = (n: number) => Math.round(Math.min(99, Math.max(20, n)))
  return {
    pace: clampA(b.pace + pot - fade - young * 0.4 + formK * 0.5),
    shooting: clampA(b.shooting + pot - young + formK + record('penalty') * 0.6 + record('freekick') * 0.3),
    dribbling: clampA(b.dribbling + pot - young + formK - fade * 0.4 + record('dribble')),
    freekicks: clampA(b.freekicks + pot - young * 0.8 + p.age * 0.2 + record('freekick')),
    composure: clampA(b.composure + calm + Math.min(12, Math.max(0, p.age - 18) * 0.9) - young * 0.5),
    physical: clampA(b.physical + pot * 0.5 - phys + formK * 0.4),
  }
}

/** The career's drill record after one more drill. */
export function addDrill(rec: DrillRecord | undefined, r: DrillResult): DrillRecord {
  const old = rec?.[r.drill] ?? { made: 0, of: 0 }
  return { ...rec, [r.drill]: { made: old.made + r.made, of: old.of + r.of } }
}

// ----- Bio and season statistics ---------------------------------------------------------------------------------------


/** The player's build and style, drawn once from the career seed (the same career always gives the same player). */
export type Bio = { height: number; weight: number; foot: 'Right' | 'Left'; weakFoot: number; skillMoves: number }
export function bioOf(seed: string, position: string, potential: number): Bio {
  const r = createRng(hashSeed(`${seed}:bio`))
  const tall = position === 'defender' ? 8 : position === 'midfielder' ? 0 : 3
  const height = Math.round(170 + tall + r() * 16)
  return {
    height,
    weight: Math.round(height - 108 + r() * 10),
    foot: r() < 0.24 ? 'Left' : 'Right',
    weakFoot: 1 + Math.min(4, Math.floor(r() * 3 + potential * 0.4)),
    skillMoves: 1 + Math.min(4, Math.floor(r() * 2 + (position === 'defender' ? 0.5 : 1.5) + potential * 0.3)),
  }
}

/** One season on the pitch, as a stats site would show it. */
export type SeasonStats = { apps: number; goals: number; assists: number; cleanSheets: number; rating: number }
const RATES: Record<string, { goals: number; assists: number }> = {
  striker: { goals: 0.32, assists: 0.12 },
  midfielder: { goals: 0.11, assists: 0.2 },
  defender: { goals: 0.04, assists: 0.06 },
}
/** Worked out from the season's end meters, the club level and the age: in form, you play more and score more. */
export function seasonStats(seed: string, season: number, position: string, age: number, m: { form: number; rep: number }, tier: number): SeasonStats {
  const r = createRng(hashSeed(`${seed}:stats:${season}`))
  const young = age < 18 ? 0.45 : age < 20 ? 0.75 : age > 34 ? 0.7 : 1
  const apps = Math.max(1, Math.min(46, Math.round((18 + m.form * 0.26 + r() * 6) * young)))
  const rate = RATES[position] ?? RATES.striker
  const sharp = 0.55 + m.form / 100 + (r() - 0.5) * 0.3
  return {
    apps,
    goals: Math.round(apps * rate.goals * sharp),
    assists: Math.round(apps * rate.assists * sharp),
    cleanSheets: position === 'defender' ? Math.round(apps * (0.18 + tier * 0.05) * (0.7 + r() * 0.5)) : 0,
    rating: Math.round(Math.min(9.4, Math.max(5.6, 6.1 + (m.form - 50) / 40 + (m.rep - 50) / 90 + (r() - 0.5) * 0.4)) * 10) / 10,
  }
}

/** Career totals across every season played. */
export function careerTotals(history: readonly { stats?: SeasonStats }[]) {
  const s = history.map((h) => h.stats).filter((x): x is SeasonStats => !!x)
  const sum = (k: keyof SeasonStats) => s.reduce((n, x) => n + x[k], 0)
  const apps = sum('apps')
  return {
    seasons: s.length, apps, goals: sum('goals'), assists: sum('assists'), cleanSheets: sum('cleanSheets'),
    rating: apps ? Math.round((s.reduce((n, x) => n + x.rating * x.apps, 0) / apps) * 10) / 10 : 0,
    best: s.length ? Math.max(...s.map((x) => x.rating)) : 0,
  }
}
