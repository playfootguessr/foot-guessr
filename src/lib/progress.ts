import type { RoundType } from '../types'
import type { Lang } from './i18n'
import type { CareerState, PantheonEntry } from './career'
import type { Drill } from './pitch'

export type DayResult = {
  total: number
  squares: string
  /** `score` is accuracy (0-1000); `bonus` is the speed bonus (older saved days have none). */
  rounds: { type: RoundType; matchId: string; score: number; bonus?: number }[]
}
export type Progress = { days: Record<string, DayResult>; /** Ids of finished Learn lessons. */ learned?: string[]; /** Chosen interface language. */ lang?: Lang; /** Season story: seasons finished and the best ending id. */ season?: { plays: number; best?: string }; /** Career in progress, saved after every season so a player can resume. */ career?: CareerState; /** Career records kept on this phone: plays, best score, badges and the Panthéon. */ careerStats?: { plays: number; best: number; badges: string[]; pantheon: PantheonEntry[]; dailyDone?: string }; /** Sound and vibration on lock-in; off unless true. */ feedback?: boolean; /** Daily badges earned so far (ids from lib/badges.ts); never removed. */ badges?: string[]; /** Storage format version (see migrate). */ v?: number; /** Rounds already answered in today's Daily, so a reload resumes instead of restarting. */ inProgress?: InProgress; /** Today's drill, one result per day (its own streak). */ drills?: Record<string, DrillDay> }
/** One Today's-drill result (see lib/daily-drill.ts). */
export type DrillDay = { drill: Drill; made: number; of: number; score: number }
export type InProgress = { day: string; results: { score: number; bonus?: number }[] }

const DAY_MS = 86_400_000
const toDay = (key: string) => Math.round(Date.parse(key + 'T00:00:00Z') / DAY_MS)

/** Current streak counts back from today, or from yesterday if today isn't played yet. */
export function streakInfo(days: Record<string, unknown>, today: string): { current: number; best: number } {
  const nums = new Set(Object.keys(days).map(toDay))
  let cursor = toDay(today)
  if (!nums.has(cursor)) cursor -= 1
  let current = 0
  while (nums.has(cursor)) { current++; cursor-- }

  let best = 0
  for (const n of nums) {
    if (nums.has(n - 1)) continue // only start counting at the beginning of a run
    let len = 0
    while (nums.has(n + len)) len++
    best = Math.max(best, len)
  }
  return { current, best }
}

/** A streak freeze is earned after every this many consecutive played days. */
export const FREEZE_EVERY = 7

export type StreakState = {
  /** Consecutive played days (a day bridged by a freeze keeps the run alive but is not counted). */
  current: number
  best: number
  /** A freeze is held right now (at most one). */
  freezeHeld: boolean
  /** Days that a freeze bridged, oldest first. */
  freezeUsed: string[]
  /** Today is not played yet and yesterday was missed: the held freeze will cover it. */
  freezePending: boolean
  /** Played days still needed in the current run to earn the next freeze (1 to 7), 0 while one is held. */
  untilFreeze: number
}

const fromDay = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10)

/**
 * Streak with one free "streak freeze". Pure and derived from the saved days alone, so there is nothing extra to
 * store or corrupt: every 7th consecutive played day earns a freeze (at most one held); a single missed day between
 * two played days is bridged by the held freeze, which is then used up. Two or more missed days break the streak.
 */
export function streakWithFreeze(days: Record<string, unknown>, today: string): StreakState {
  const nums = [...new Set(Object.keys(days).map(toDay))].sort((a, b) => a - b)
  let streak = 0
  let best = 0
  let held = false
  const used: string[] = []
  let prev: number | null = null
  for (const n of nums) {
    if (prev !== null) {
      const gap = n - prev
      if (gap === 2 && held) {
        held = false
        used.push(fromDay(prev + 1))
      } else if (gap > 1) streak = 0
    }
    streak++
    best = Math.max(best, streak)
    if (streak % FREEZE_EVERY === 0) held = true
    prev = n
  }
  const t = toDay(today)
  let current = streak
  let pending = false
  if (prev === null) current = 0
  else if (t - prev === 2 && held) pending = true
  else if (t - prev > 1) current = 0
  return {
    current,
    best,
    freezeHeld: held,
    freezeUsed: used,
    freezePending: pending && current > 0,
    untilFreeze: held ? 0 : FREEZE_EVERY - (current % FREEZE_EVERY),
  }
}

/** Highest daily total saved, optionally ignoring one day (to ask "is today a new best?"). */
export function personalBest(days: Record<string, { total: number }>, except?: string): number {
  return Math.max(0, ...Object.entries(days).filter(([k]) => k !== except).map(([, d]) => d.total ?? 0))
}

const STORAGE_KEY = 'football-guessr:v1'
/** Current shape of the saved object. The key keeps its old name so existing players keep their data. */
export const STORAGE_VERSION = 2

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)

function validDay(d: unknown): d is DayResult {
  return isObj(d) && isNum(d.total) && Array.isArray(d.rounds)
}

function validCareer(c: unknown): c is CareerState {
  return isObj(c) && typeof c.seed === 'string' && typeof c.position === 'string' && isObj(c.choices) && isObj(c.meters) && isNum(c.age) && isNum(c.season) && typeof c.clubId === 'string'
}

function validStats(s: unknown): s is NonNullable<Progress['careerStats']> {
  return isObj(s) && isNum(s.plays) && isNum(s.best) && Array.isArray(s.badges) && s.badges.every((b) => typeof b === 'string') && Array.isArray(s.pantheon)
}

function validDrillDay(d: unknown): d is DrillDay {
  return isObj(d) && (d.drill === 'penalty' || d.drill === 'freekick' || d.drill === 'dribble') && isNum(d.made) && isNum(d.of) && isNum(d.score)
}

function validInProgress(p: unknown): p is InProgress {
  return isObj(p) && typeof p.day === 'string' && Array.isArray(p.results) && p.results.every((r) => isObj(r) && isNum(r.score))
}

/**
 * Turns whatever was stored (any older version, or garbage) into a usable Progress, dropping any field
 * whose shape is wrong instead of letting it crash the app later. Returns null when nothing usable exists.
 */
export function migrate(raw: unknown): Progress | null {
  if (!isObj(raw) || !isObj(raw.days)) return null
  const p: Progress = { days: {}, v: STORAGE_VERSION }
  for (const [k, d] of Object.entries(raw.days)) if (validDay(d)) p.days[k] = d
  if (Array.isArray(raw.learned)) p.learned = raw.learned.filter((x): x is string => typeof x === 'string')
  if (raw.lang === 'en' || raw.lang === 'ar') p.lang = raw.lang
  if (isObj(raw.season) && isNum(raw.season.plays)) p.season = { plays: raw.season.plays, best: typeof raw.season.best === 'string' ? raw.season.best : undefined }
  if (validCareer(raw.career)) p.career = raw.career
  if (validStats(raw.careerStats)) p.careerStats = raw.careerStats
  if (Array.isArray(raw.badges)) p.badges = raw.badges.filter((x): x is string => typeof x === 'string')
  if (typeof raw.feedback === 'boolean') p.feedback = raw.feedback
  if (validInProgress(raw.inProgress)) p.inProgress = raw.inProgress
  if (isObj(raw.drills)) {
    const drills: Record<string, DrillDay> = {}
    for (const [k, d] of Object.entries(raw.drills)) if (validDrillDay(d)) drills[k] = d
    if (Object.keys(drills).length) p.drills = drills
  }
  return p
}

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const p = raw ? migrate(JSON.parse(raw)) : null
    if (p) return p
  } catch {
    // private mode / corrupt data: start fresh
  }
  return { days: {}, v: STORAGE_VERSION }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...p, v: STORAGE_VERSION }))
  } catch {
    // storage unavailable: streak just won't persist
  }
}

/** Erases everything this game saved on the device (used by the "Reset my data" button). */
export function resetProgress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // nothing to erase
  }
}

/**
 * Records a finished daily game. A day that is already saved is never overwritten (a second pass through
 * the game, a stale tab, or a bug must not replace the real score). Also clears the in-progress save.
 */
export function recordDay(p: Progress, day: string, result: DayResult): Progress {
  const { inProgress: _gone, ...rest } = p
  if (p.days[day]) return rest
  return { ...rest, days: { ...p.days, [day]: result } }
}

/** Saves the rounds answered so far today (replaces any earlier unfinished day). */
export function withInProgress(p: Progress, day: string, results: InProgress['results']): Progress {
  return { ...p, inProgress: { day, results: results.map((r) => ({ score: r.score, bonus: r.bonus ?? 0 })) } }
}

/** Rounds to resume with: only today's unfinished game, and never a day already played. */
export function resumeResults(p: Progress, day: string, totalRounds: number): InProgress['results'] {
  const ip = p.inProgress
  if (!ip || ip.day !== day || p.days[day] || ip.results.length >= totalRounds) return []
  return ip.results
}

/** Records today's drill. A day already saved is never overwritten: the first finished try counts. */
export function recordDrill(p: Progress, day: string, result: DrillDay): Progress {
  if (p.drills?.[day]) return p
  return { ...p, drills: { ...p.drills, [day]: result } }
}
