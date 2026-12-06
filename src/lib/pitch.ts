import { createRng, hashSeed } from './rng'
import type { Meters } from './season'
import FEEL from '../data/pitch-feel.json'

/**
 * Pitch: the playable 3D drills (penalties, free kicks, dodging shots). Every rule lives here as a pure function;
 * src/pitch draws and animates what these functions decide. World units are the season scenes' units:
 * the goal mouth is 4 wide and 1.35 high, its line at z = -3.6, the penalty spot 2.4 in front of it.
 */
export type Drill = 'penalty' | 'freekick' | 'dribble'
export const DRILLS: { id: Drill; emoji: string; label: string; blurb: string }[] = [
  { id: 'penalty', emoji: '🎯', label: 'Penalties', blurb: 'Drag to aim, shoot when the power bar is in the green.' },
  { id: 'freekick', emoji: '🌀', label: 'Free kicks', blurb: 'Over the wall or curled around it.' },
  { id: 'dribble', emoji: '💥', label: 'Dodge the shots', blurb: 'Five shooters fire at you. Slide out of the red rings, jump the low ones.' },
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
  /** 0..1: how fast and how cleverly the shooters fire at you (the club's level). */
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

// ----- Dodge the shots (drill id 'dribble', kept so saved careers still load) -------------------------------------------
// Five shooters stand across the box and fire at you; you stay on your line and get out of the way.
// Every ball is announced: the shooter glows as he winds up, then a ring on the grass shows where it will arrive.

/** Where the five shooters stand: a shallow arc across the box, facing you. */
export const SHOOTERS: Spot[] = [-2.2, -1.1, 0, 1.1, 2.2].map((x) => ({ x, z: -2.4 + Math.abs(x) * 0.3 }))
/** Your line, and how far along it you can move either way. */
export const RUNNER_Z = 2.4
export const RANGE = 1.9
/** Feel numbers (top speed, acceleration, stopping, air control, jump buffer, stick dead zone, camera follow) live in src/data/pitch-feel.json, so they can be tuned without code. */
export { FEEL }
export const MOVE_SPEED = FEEL.moveSpeed
/** Units per second squared: from standstill to top speed in `accelTime`, from top speed to a stop in `stopTime`. */
export const ACCEL = FEEL.moveSpeed / FEEL.accelTime
export const DECEL = FEEL.moveSpeed / FEEL.stopTime
export const BALLS = 28
/** A miss by less than this (beyond the hit zone) is a close call, worth more than a safe dodge. */
export const CLOSE = 0.3
export const JUMP = { time: 0.62, h: 0.6, rest: 0.3, /** feet this high clear a low drive */ clear: 0.34 }
/** How long a hit knocks you off your feet: you cannot move until you are back up. */
export const STAGGER = 0.75
/** How long before the strike the shooter's wind-up shows. */
export const WINDUP = 0.6

export type BallKind = 'drive' | 'curl' | 'lob'
/**
 * drive: low and quick, aimed when struck (a sharp shooter leads you); sidestep or jump it.
 * curl: chest high, bends after you and only commits `lock` seconds out; sidestep late.
 * lob: slow and high, lands near you with a wide drop zone; get out from under it.
 */
export const KINDS: Record<BallKind, { flight: number; lock: number | null; radius: number; jump: boolean; /** height at your line */ y: number }> = {
  drive: { flight: 0.72, lock: null, radius: 0.32, jump: true, y: 0.2 },
  curl: { flight: 0.9, lock: 0.45, radius: 0.32, jump: false, y: 0.8 },
  lob: { flight: 1.3, lock: null, radius: 0.5, jump: false, y: 1.0 },
}
export type Incoming = {
  kind: BallKind
  shooter: number
  /** Seconds into the drill when it reaches your line. */
  at: number
  flight: number
  /** Seconds before arrival when its target is fixed (the strike, except for a curler). */
  lock: number
  /** drive: how far ahead of a moving player it is aimed (0..1 of the flight). */
  lead: number
  /** How far from you it is aimed: a lob drops near you; the second ball of a double covers the side you would escape to. */
  offset: number
}
const r2 = (x: number) => Math.round(x * 100) / 100
export const strikeAt = (b: Incoming) => b.at - b.flight
export const lockAt = (b: Incoming) => b.at - b.lock

/**
 * Volleys of one ball, or two struck together by two shooters (a double): one at you, one at the side you would
 * escape to, so you pick the other side or jump. Closer together as it goes; a bigger club shoots faster, curls
 * more, leads you and doubles up more often.
 */
export function barrage(seed: string, press: number): Incoming[] {
  const r = createRng(hashSeed(`${seed}:barrage`))
  const out: Incoming[] = []
  let at = 2.4
  for (let v = 0; out.length < BALLS; v++) {
    const roll = r()
    // the first three teach the three balls; then anything goes
    const kind: BallKind = v < 2 ? 'drive' : v === 2 ? 'lob' : roll < 0.22 + press * 0.25 ? 'curl' : roll < 0.65 + press * 0.08 ? 'drive' : 'lob'
    const k = KINDS[kind]
    const flight = r2(k.flight * (1 - 0.2 * press))
    const strike = at - flight
    const double = v >= 3 && out.length < BALLS - 1 && r() < 0.3 + press * 0.3
    const side = r() < 0.5 ? -1 : 1
    for (let n = 0; n < (double ? 2 : 1); n++) {
      // a shooter never has to strike twice within a second
      const free = SHOOTERS.map((_, s) => s).filter((s) => !out.some((b) => b.shooter === s && Math.abs(strikeAt(b) - strike) < 1))
      const shooter = free.length ? free[Math.floor(r() * free.length)] : Math.floor(r() * SHOOTERS.length)
      const lob = kind === 'lob' ? (r() < 0.5 ? -1 : 1) * r() * 0.3 : 0
      out.push({
        kind, shooter, at: r2(at), flight, lock: kind === 'curl' ? k.lock! : flight,
        lead: kind === 'drive' && v >= 2 && n === 0 ? r2(r() * press * 0.8) : 0,
        offset: r2(n === 1 ? side * (k.radius * 2 + 0.25) : lob),
      })
    }
    at += Math.max(0.85, 1.6 - v * 0.04 - press * 0.2) + (double ? 0.25 : 0)
  }
  return out
}

/** Where a ball is aimed, decided at its lock time from where you are and how you are moving. */
export const aimFor = (b: Incoming, x: number, vx: number) => clamp(x + (b.kind === 'drive' ? vx * b.flight * b.lead : 0) + b.offset, -RANGE, RANGE)

/** Where the ball is at u (0 at the strike, 1 at your line). A curler bends out then back in; a lob climbs and drops. */
export function incomingAt(b: Incoming, target: number, u: number): [number, number, number] {
  const s = SHOOTERS[b.shooter]
  const k = KINDS[b.kind]
  const bend = b.kind === 'curl' ? (target >= s.x ? -1 : 1) * 0.9 * Math.sin(Math.PI * u) : 0
  const arc = b.kind === 'lob' ? 2.4 : b.kind === 'curl' ? 0.35 : 0.05
  const end = RUNNER_Z - 0.15
  return [s.x + (target - s.x) * u + bend, 0.1 + (k.y - 0.1) * u + arc * 4 * u * (1 - u), s.z + 0.35 + (end - s.z - 0.35) * u]
}

/** You, on your line: position, speed, last jump and when you are back up after a hit. */
/** A jump pressed this long before it is allowed (still landing, resting or getting up) is kept and happens as soon as it can. */
export const JUMP_BUFFER = FEEL.jumpBuffer
export type Runner = { x: number; vx: number; jumpAt: number; downUntil: number; /** when a jump was pressed too early, else -9 */ queued: number }
export const newRunner = (): Runner => ({ x: 0, vx: 0, jumpAt: -9, downUntil: -9, queued: -9 })
const canJump = (r: Runner, t: number) => t >= r.downUntil && t - r.jumpAt >= JUMP.time + JUMP.rest
export const heightAt = (r: Runner, t: number) => {
  const k = (t - r.jumpAt) / JUMP.time
  return k >= 0 && k <= 1 ? JUMP.h * 4 * k * (1 - k) : 0
}
/**
 * Move toward `want`, speeding up and slowing down like a person: `ACCEL` to reach speed, `DECEL` to brake, braking early
 * enough to stop on `want` instead of overshooting it. `cap` (0..1) limits the top speed (a half-pushed stick); slower in the air,
 * not at all while down.
 */
export function stepRunner(r: Runner, want: number | null, t: number, dt: number, cap = 1) {
  if (r.queued > -9) {
    if (t - r.queued > JUMP_BUFFER) r.queued = -9
    else if (canJump(r, t)) {
      r.jumpAt = t
      r.queued = -9
    }
  }
  if (t < r.downUntil || dt <= 0) {
    r.vx = 0
    return
  }
  if (want === null) {
    // let go: brake to a stop wherever that is
    r.vx -= clamp(r.vx, -DECEL * dt, DECEL * dt)
    r.x = clamp(r.x + r.vx * dt, -RANGE, RANGE)
    if (Math.abs(r.x) >= RANGE) r.vx = 0
    return
  }
  const to = clamp(want, -RANGE, RANGE)
  const gap = to - r.x
  const top = MOVE_SPEED * clamp(cap, 0, 1) * (heightAt(r, t) > 0 ? FEEL.airControl : 1)
  // brake early enough to stop on the target (looking one frame ahead, so it never arrives fast and snaps)
  const ahead = Math.max(0, Math.abs(gap) - Math.abs(r.vx) * dt)
  const target = Math.abs(gap) < 1e-4 ? 0 : Math.sign(gap) * Math.min(top, Math.sqrt(2 * DECEL * ahead))
  const speedingUp = Math.abs(target) > Math.abs(r.vx) && (r.vx === 0 || Math.sign(target) === Math.sign(r.vx))
  const rate = (speedingUp ? ACCEL : DECEL) * dt
  r.vx += clamp(target - r.vx, -rate, rate)
  let x = r.x + r.vx * dt
  // arrive exactly rather than jitter round the target
  if (gap !== 0 && Math.sign(to - x) !== Math.sign(gap)) {
    x = to
    r.vx = 0
  }
  if (Math.abs(x) >= RANGE) {
    x = clamp(x, -RANGE, RANGE)
    r.vx = 0
  }
  r.x = x
}
/** Where you come to rest if you let go now (stepRunner with want = null). */
export const stopPoint = (r: Runner) => clamp(r.x + (Math.sign(r.vx) * r.vx * r.vx) / (2 * DECEL), -RANGE, RANGE)
/** Jump, if you are on your feet and rested. Returns whether you left the ground. */
export function jump(r: Runner, t: number) {
  if (!canJump(r, t)) {
    r.queued = t // too early: kept for JUMP_BUFFER seconds
    return false
  }
  r.jumpAt = t
  r.queued = -9
  return true
}
export type DodgeResult = 'close' | 'dodged' | 'jumped' | 'hit'
/** What happens when a ball reaches your line. */
export function judgeBall(b: Incoming, target: number, r: Runner, t: number): DodgeResult {
  const k = KINDS[b.kind]
  const miss = Math.abs(r.x - target) - k.radius
  if (miss >= 0) return miss < CLOSE ? 'close' : 'dodged'
  if (k.jump && heightAt(r, t) >= JUMP.clear) return 'jumped'
  return 'hit'
}
/** A hit knocks you down for `STAGGER` seconds. */
export function knockDown(r: Runner, t: number) {
  r.downUntil = t + STAGGER
  r.queued = -9
  r.vx = 0
}

// ----- Results and the career ------------------------------------------------------------------------------------------

export type DrillResult = { drill: Drill; /** Goals (kicks) or balls avoided (dodging). */ made: number; of: number; /** 0..100 */ score: number }

export const shotPoints: Record<ShotResult, number> = { goal: 100, post: 35, bar: 35, saved: 25, wide: 0, over: 0, wall: 10 }
export const dodgePoints: Record<DodgeResult, number> = { close: 100, jumped: 90, dodged: 75, hit: 0 }
export function drillResult(drill: Drill, outcomes: readonly (ShotResult | DodgeResult)[]): DrillResult {
  const pts = outcomes.map((o) => (drill === 'dribble' ? dodgePoints[o as DodgeResult] : shotPoints[o as ShotResult]) ?? 0)
  const made = outcomes.filter((o) => (drill === 'dribble' ? o !== 'hit' : o === 'goal')).length
  const of = drill === 'dribble' ? BALLS : KICKS
  return { drill, made, of, score: Math.round(pts.reduce((a, b) => a + b, 0) / of) }
}

/** A career moment has three outcomes, best first: two goals out of three (or five balls in six avoided) is the best one. */
export function outcomeIndex(r: DrillResult): 0 | 1 | 2 {
  const good = r.drill === 'dribble' ? Math.ceil(r.of * 0.83) : 2
  const fair = r.drill === 'dribble' ? Math.ceil(r.of * 0.58) : 1
  return r.made >= good ? 0 : r.made >= fair ? 1 : 2
}

/** The drill played by the computer, for phones without 3D: a sensible kick or run with the career's skill. */
export function autoPlay(drill: Drill, skill: Skill, seed: string): DrillResult {
  const rng = createRng(hashSeed(`${seed}:auto:${drill}`))
  if (drill === 'dribble') {
    // A bot with human reflexes: it reacts a little after a ball is aimed (faster with better form), sometimes not at all,
    // and steps out of the ring on the side with more room, or jumps a low drive.
    const balls = barrage(seed, skill.press)
    const react = 0.42 - 0.25 * skill.steady
    const sees = balls.map(() => rng() < 0.6 + skill.steady * 0.38)
    const hops = balls.map((b) => b.kind === 'drive' && rng() < 0.3)
    const me = newRunner()
    const aims = new Map<number, number>()
    const outcomes: DodgeResult[] = []
    let want = 0
    const dt = 1 / 30
    for (let t = 0, next = 0; next < balls.length; t += dt) {
      balls.forEach((b, i) => {
        if (!aims.has(i) && t >= lockAt(b)) aims.set(i, aimFor(b, me.x, me.vx))
      })
      const i = balls.findIndex((b, j) => j >= next && sees[j] && aims.has(j) && t >= lockAt(b) + react && (hops[j] || Math.abs(me.x - aims.get(j)!) < KINDS[b.kind].radius + 0.12))
      if (i >= 0) {
        const b = balls[i], to = aims.get(i)!
        // step away from this ring, and away from any other ring arriving with it
        const twin = balls.findIndex((c, j) => j !== i && j >= next && aims.has(j) && Math.abs(c.at - b.at) < 0.3)
        const away = twin >= 0 ? Math.sign(to - aims.get(twin)!) || 1 : to > 0 ? -1 : 1
        if (hops[i]) {
          if (b.at - t < 0.32) jump(me, t)
        } else want = to + away * (KINDS[b.kind].radius + 0.4)
      }
      stepRunner(me, want, t, dt)
      while (next < balls.length && t >= balls[next].at) {
        const b = balls[next]
        const res = judgeBall(b, aims.get(next) ?? aimFor(b, me.x, me.vx), me, t)
        if (res === 'hit') knockDown(me, t)
        outcomes.push(res)
        next++
      }
    }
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
