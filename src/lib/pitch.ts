import { createRng, hashSeed } from './rng'
import type { Meters } from './season'

/**
 * Pitch: the playable 3D drills (penalties, free kicks, dribbling). Every rule lives here as a pure function;
 * src/pitch draws and animates what these functions decide. World units are the season scenes' units:
 * the goal mouth is 4 wide and 1.35 high, its line at z = -3.6, the penalty spot 2.4 in front of it.
 */
export type Drill = 'penalty' | 'freekick' | 'dribble'
export const DRILLS: { id: Drill; emoji: string; label: string; blurb: string }[] = [
  { id: 'penalty', emoji: '🎯', label: 'Penalties', blurb: 'Drag to aim, shoot when the power bar is in the green.' },
  { id: 'freekick', emoji: '🌀', label: 'Free kicks', blurb: 'Over the wall or curled around it.' },
  { id: 'dribble', emoji: '⚡', label: 'Dribbling', blurb: 'Swipe to dodge, skill move to beat your man.' },
]
export const GOAL = { z: -3.6, halfW: 2, h: 1.35 }
export const PENALTY_SPOT = { x: 0, z: GOAL.z + 2.4 }
export const KICKS = 3
export const WALL = { half: 0.9, h: 1.0, gap: 2.0 }
/** Power range that gives the best shot: hard enough to beat the keeper, not so hard it flies off. */
export const SWEET = [0.6, 0.88] as const

export type Skill = {
  /** 0..1: how true your shots fly (form, plus a little respect). */
  steady: number
  /** 0..1: how good the keeper is (the club's level). */
  keeper: number
  /** 0..1: how many defenders read your dribble (the club's level). */
  press: number
}
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))

/** Career meters, the drill's attribute and the club's tier (1-5) set how hard the drill is. A striker shoots a little truer, a midfielder dribbles a little better. */
export function skillOf(m: Meters, tier = 3, position = 'striker', /** The attribute the drill relies on (career-attrs.ts), 20-99. */ attr = 65): Skill {
  const bonus = position === 'striker' ? 0.06 : position === 'midfielder' ? 0.03 : 0
  return {
    steady: clamp(0.15 + (m.form / 100) * 0.6 + (m.rep / 100) * 0.15 + bonus + (attr - 65) / 150),
    keeper: clamp(0.2 + tier * 0.12),
    press: clamp(0.15 + tier * 0.1 - (position === 'midfielder' ? 0.05 : 0) - (attr - 65) / 200),
  }
}
export const TRAINING_SKILL: Skill = { steady: 0.6, keeper: 0.45, press: 0.4 }

/** The power bar: a triangle wave, 0 to 1 and back in 1.6 seconds. */
export const powerAt = (seconds: number) => {
  const p = (((seconds / 1.6) % 1) + 1) % 1
  return p < 0.5 ? p * 2 : 2 - p * 2
}

// ----- Ball flight -----------------------------------------------------------------------------------------------------

export type Spot = { x: number; z: number }
export type Aim = { x: number; y: number }
/** Flight time in seconds: harder is faster. */
export const flightTime = (power: number, drill: Drill) => (drill === 'freekick' ? 1.2 : 1) * (1.15 - 0.7 * clamp(power))
/** Height of the arc above the straight line: a free kick is lofted over the wall unless it is curled round it. */
const arcOf = (drill: Drill, curl: number) => (drill === 'freekick' ? 0.95 - Math.abs(curl) * 0.5 : 0.08)

/** Where the ball is at u (0 at the kick, 1 on the goal line). */
export function ballAt(from: Spot, to: Aim, curl: number, drill: Drill, u: number): [number, number, number] {
  const x = from.x + (to.x - from.x) * u + curl * 1.4 * Math.sin(Math.PI * u)
  const y = 0.1 + (to.y - 0.1) * u + arcOf(drill, curl) * 4 * u * (1 - u)
  const z = from.z + (GOAL.z - from.z) * u
  return [x, y, z]
}

/** A free kick's spot: 25 to 30 metres out, central or to one side, drawn from the seed so the same seed gives the same kicks. */
export function freeKickSpot(seed: string, n: number): Spot {
  const r = createRng(hashSeed(`${seed}:fk:${n}`))
  return { x: Math.round((r() * 4.4 - 2.2) * 100) / 100, z: Math.round((1.7 + r() * 0.8) * 100) / 100 }
}
/** The wall stands `WALL.gap` from the ball, on the line from the ball to the middle of the goal. */
export function wallFor(spot: Spot): Spot {
  const dx = 0 - spot.x, dz = GOAL.z - spot.z
  const len = Math.hypot(dx, dz)
  return { x: spot.x + (dx / len) * WALL.gap, z: spot.z + (dz / len) * WALL.gap }
}

// ----- Keeper and outcome ----------------------------------------------------------------------------------------------

export type KeeperPlan = { x: number; y: number; read: boolean }
/** The keeper picks a side before the kick; a good keeper sometimes reads the shot instead. */
export function keeperPlan(rng: () => number, level: number, shot: Aim): KeeperPlan {
  if (rng() < 0.1 + level * 0.25) return { x: clamp(shot.x, -1.5, 1.5), y: clamp(shot.y, 0.3, 1), read: true }
  const r = rng()
  const x = r < 0.2 ? 0 : r < 0.6 ? -1.35 : 1.35
  return { x, y: rng() < 0.6 ? 0.35 : 0.95, read: false }
}

export type ShotResult = 'goal' | 'saved' | 'post' | 'bar' | 'wide' | 'over' | 'wall'
export type Shot = { drill: 'penalty' | 'freekick'; from: Spot; aim: Aim; power: number; curl: number }
export type ShotOutcome = { result: ShotResult; /** Where the ball actually went (aim plus error). */ to: Aim; keeper: KeeperPlan; time: number; /** For 'wall': how far along the flight it hits. */ blockedAt?: number }

/** One kick, start to finish. `rng` decides the miss-hit and the keeper; the rest is geometry. */
export function resolveShot(shot: Shot, skill: Skill, rng: () => number): ShotOutcome {
  const power = clamp(shot.power)
  // Error grows with power and shrinks with form; a soft or overhit ball is also less accurate.
  const off = power < SWEET[0] ? (SWEET[0] - power) * 0.6 : power > SWEET[1] ? (power - SWEET[1]) * 3 : 0
  const sigma = ((0.5 - 0.36 * skill.steady) * (0.45 + 0.75 * power) + off) * (shot.drill === 'freekick' ? 1.45 : 1)
  const gauss = () => (rng() + rng() + rng() - 1.5) * 1.6
  const to = { x: shot.aim.x + gauss() * sigma, y: Math.max(0.05, shot.aim.y + gauss() * sigma * 0.7 + (power > SWEET[1] ? (power - SWEET[1]) * 3.5 : 0)) }
  const time = flightTime(power, shot.drill)
  const keeper = keeperPlan(rng, skill.keeper, to)
  const out = (result: ShotResult, blockedAt?: number): ShotOutcome => ({ result, to, keeper, time, blockedAt })
  if (shot.drill === 'freekick') {
    const w = wallFor(shot.from)
    const u = (shot.from.z - w.z) / (shot.from.z - GOAL.z)
    const [bx, by] = ballAt(shot.from, to, shot.curl, 'freekick', u)
    if (Math.abs(bx - w.x) < WALL.half + 0.08 && by < WALL.h + 0.06) return out('wall', u)
  }
  const ax = Math.abs(to.x)
  if (to.y > GOAL.h + 0.08 && ax < GOAL.halfW + 0.3) return to.y < GOAL.h + 0.16 && ax < GOAL.halfW ? out('bar') : out('over')
  if (ax > GOAL.halfW + 0.1) return out(to.y > GOAL.h ? 'over' : 'wide')
  if (ax > GOAL.halfW - 0.08) return out('post')
  if (to.y > GOAL.h - 0.06) return out('bar')
  // Reach grows with the keeper's level and with the time he has; a read shot is easier to stop, a corner is hardest.
  const slow = clamp(time / 0.75, 0.6, 1.4)
  const reachX = (0.32 + 0.5 * skill.keeper) * slow * (keeper.read ? 1.15 : 1)
  const reachY = (0.3 + 0.35 * skill.keeper) * slow
  const corner = ax > 1.45 && (to.y > 0.85 || to.y < 0.3) ? 0.42 : 1
  // A slow ball gives a keeper who went the wrong way time to get back.
  // (not a ball past him on the side he dived to: that one he simply has to reach)
  const wrongWay = !(keeper.x !== 0 && Math.sign(keeper.x) === Math.sign(to.x) && Math.abs(to.x) > Math.abs(keeper.x) - 0.2)
  const back = wrongWay ? Math.min(Math.abs(to.x - keeper.x), Math.max(0, time - 0.55) * 2.2) : 0
  const saved = Math.abs(to.x - keeper.x) - back < reachX * corner && Math.abs(to.y - keeper.y) < reachY + (keeper.x === 0 ? 0.25 : 0)
  return out(saved ? 'saved' : 'goal')
}

// ----- Dribbling -------------------------------------------------------------------------------------------------------

export const LANES = [-1.1, 0, 1.1] as const
export type Lane = 0 | 1 | 2
export type Defender = { lane: Lane; /** Seconds into the run when he reaches you. */ at: number; /** A shadowing defender moves into your lane `SHADOW` seconds before he arrives. */ shadow: boolean }
export const DEFENDERS = 6
export const SHADOW = 0.8
/** Time to move from one lane to the next. */
export const LANE_TIME = 0.18
/** A skill move beats the man if he arrives this long after you start it. */
export const SKILL_WINDOW = [0.08, 0.6] as const
export const RUN_SPEED = 3.4

/** Six defenders in a row, closer together as the run goes on; the better the club, the more of them read your run. */
export function dribbleCourse(seed: string, press: number): Defender[] {
  const r = createRng(hashSeed(`${seed}:dribble`))
  const out: Defender[] = []
  let at = 2.2
  let last: Lane = 1
  for (let i = 0; i < DEFENDERS; i++) {
    let lane = Math.floor(r() * 3) as Lane
    if (lane === last && r() < 0.5) lane = ((lane + 1 + Math.floor(r() * 2)) % 3) as Lane
    out.push({ lane, at: Math.round(at * 100) / 100, shadow: i >= 1 && r() < 0.15 + press * 0.6 })
    last = lane
    at += 1.75 - i * 0.1
  }
  return out
}
export type LaneChange = { t: number; lane: Lane }
/** Your lane at time t: a change counts once you have finished moving across. */
export function laneAt(changes: readonly LaneChange[], t: number, start: Lane = 1): Lane {
  let lane = start
  for (const c of changes) if (c.t + LANE_TIME <= t) lane = c.lane
  return lane
}
/** The lane a defender attacks: his own, or yours as it was when he started to shadow you. */
export const defenderLane = (d: Defender, changes: readonly LaneChange[]): Lane => (d.shadow ? laneAt(changes, d.at - SHADOW) : d.lane)
export type DuelResult = 'dodged' | 'skill' | 'tackled'
/** What happens when a defender reaches you. */
export function judgeDuel(d: Defender, changes: readonly LaneChange[], skills: readonly number[]): DuelResult {
  if (laneAt(changes, d.at) !== defenderLane(d, changes)) return 'dodged'
  return skills.some((s) => d.at - s >= SKILL_WINDOW[0] && d.at - s <= SKILL_WINDOW[1]) ? 'skill' : 'tackled'
}

// ----- Results and the career ------------------------------------------------------------------------------------------

export type DrillResult = { drill: Drill; /** Goals (kicks) or defenders beaten (dribble). */ made: number; of: number; /** 0..100 */ score: number }

export const shotPoints: Record<ShotResult, number> = { goal: 100, post: 35, bar: 35, saved: 25, wide: 0, over: 0, wall: 10 }
export const duelPoints: Record<DuelResult, number> = { skill: 100, dodged: 70, tackled: 0 }
export function drillResult(drill: Drill, outcomes: readonly (ShotResult | DuelResult)[]): DrillResult {
  const pts = outcomes.map((o) => (drill === 'dribble' ? duelPoints[o as DuelResult] : shotPoints[o as ShotResult]) ?? 0)
  const made = outcomes.filter((o) => o === 'goal' || o === 'skill' || o === 'dodged').length
  const of = drill === 'dribble' ? DEFENDERS : KICKS
  return { drill, made, of, score: Math.round(pts.reduce((a, b) => a + b, 0) / of) }
}

/** A career moment has three outcomes, best first: two goals out of three (or five defenders beaten) is the best one. */
export function outcomeIndex(r: DrillResult): 0 | 1 | 2 {
  const good = r.drill === 'dribble' ? 5 : 2
  const fair = r.drill === 'dribble' ? 3 : 1
  return r.made >= good ? 0 : r.made >= fair ? 1 : 2
}

/** The drill played by the computer, for phones without 3D: a sensible kick or run with the career's skill. */
export function autoPlay(drill: Drill, skill: Skill, seed: string): DrillResult {
  const rng = createRng(hashSeed(`${seed}:auto:${drill}`))
  if (drill === 'dribble') {
    const course = dribbleCourse(seed, skill.press)
    const changes: LaneChange[] = []
    const skills: number[] = []
    const outcomes = course.map((d) => {
      const target = defenderLane(d, changes)
      const late = d.shadow ? SHADOW : 1
      if (rng() < 0.35 + skill.steady * 0.5) {
        if (rng() < 0.5) changes.push({ t: d.at - late + 0.1, lane: ((target + 1 + Math.floor(rng() * 2)) % 3) as Lane })
        else skills.push(d.at - 0.3)
      }
      return judgeDuel(d, changes, skills)
    })
    return drillResult(drill, outcomes)
  }
  const outcomes = Array.from({ length: KICKS }, (_, n) => {
    const from = drill === 'penalty' ? PENALTY_SPOT : freeKickSpot(seed, n)
    const side = rng() < 0.5 ? -1 : 1
    const aim = { x: side * (1.2 + rng() * 0.5), y: 0.3 + rng() * 0.8 }
    const curl = drill === 'freekick' ? -side * 0.2 : 0
    return resolveShot({ drill, from, aim, power: 0.55 + rng() * 0.35, curl }, skill, rng).result
  })
  return drillResult(drill, outcomes)
}
