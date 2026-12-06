import { describe, expect, it } from 'vitest'
import {
  BALLS, CLOSE, FEEL, GOAL, JUMP, JUMP_BUFFER, KICKS, MOVE_SPEED, KINDS, PENALTY_SPOT, RANGE, RUNNER_Z, SHOOTERS, STAGGER, TRAINING_SKILL, WALL, aimFor, autoPlay, ballAt, barrage, drillResult,
  freeKickSpot, heightAt, incomingAt, jump, judgeBall, knockDown, lockAt, newRunner, outcomeIndex, stopPoint, powerAt, resolveShot, skillOf, stepRunner, strikeAt, wallFor,
  type Aim, type Incoming, type Shot, type ShotResult, type Skill,
} from './pitch'
import { createRng } from './rng'

/** Share of goals over many kicks of the same shot. */
function rate(shot: Omit<Shot, 'drill' | 'from'> & Partial<Pick<Shot, 'drill' | 'from'>>, skill: Skill = TRAINING_SKILL, n = 3000) {
  const rng = createRng(7)
  const tally: Partial<Record<ShotResult, number>> = {}
  for (let i = 0; i < n; i++) {
    const r = resolveShot({ drill: 'penalty', from: PENALTY_SPOT, ...shot }, skill, rng).result
    tally[r] = (tally[r] ?? 0) + 1
  }
  const share = (k: ShotResult) => (tally[k] ?? 0) / n
  return { goal: share('goal'), off: share('wide') + share('over'), wall: share('wall'), saved: share('saved') }
}
const corner: Aim = { x: 1.65, y: 0.9 }

describe('penalties', () => {
  it('the power bar sweeps 0 to 1 and back', () => {
    expect(powerAt(0)).toBe(0)
    expect(powerAt(0.8)).toBeCloseTo(1)
    expect(powerAt(1.6)).toBeCloseTo(0)
  })
  it('a firm shot into the corner usually scores', () => {
    const r = rate({ aim: corner, power: 0.75, curl: 0 })
    expect(r.goal).toBeGreaterThan(0.5)
    expect(r.goal).toBeLessThan(0.9)
  })
  it('a soft shot down the middle is usually saved', () => {
    expect(rate({ aim: { x: 0, y: 0.4 }, power: 0.3, curl: 0 }).goal).toBeLessThan(0.4)
  })
  it('blasting it sends many over the bar', () => {
    const hard = rate({ aim: corner, power: 1, curl: 0 })
    expect(hard.off).toBeGreaterThan(0.3)
    expect(hard.goal).toBeLessThan(rate({ aim: corner, power: 0.75, curl: 0 }).goal)
  })
  it('form helps and a better keeper hurts', () => {
    const shot = { aim: corner, power: 0.75, curl: 0 }
    expect(rate(shot, skillOf({ form: 90, fans: 50, rep: 80 }, 3)).goal).toBeGreaterThan(rate(shot, skillOf({ form: 20, fans: 50, rep: 20 }, 3)).goal)
    expect(rate(shot, skillOf({ form: 60, fans: 50, rep: 60 }, 5)).goal).toBeLessThan(rate(shot, skillOf({ form: 60, fans: 50, rep: 60 }, 1)).goal)
  })
  it('a shot outside the posts is never a goal', () => {
    expect(rate({ aim: { x: GOAL.halfW + 1.2, y: 0.5 }, power: 0.7, curl: 0 }).goal).toBeLessThan(0.05)
  })
})

describe('free kicks', () => {
  const spot = { x: 0, z: 2.2 }
  it('the wall stands between the ball and the goal', () => {
    const w = wallFor(spot)
    expect(w.x).toBeCloseTo(0)
    expect(spot.z - w.z).toBeCloseTo(WALL.gap)
  })
  it('the ball path starts at the ball and ends on the aim', () => {
    expect(ballAt(spot, corner, 0.6, 'freekick', 0)).toEqual([0, 0.1, 2.2])
    const end = ballAt(spot, corner, 0.6, 'freekick', 1)
    expect(end[0]).toBeCloseTo(corner.x)
    expect(end[1]).toBeCloseTo(corner.y)
    expect(end[2]).toBeCloseTo(GOAL.z)
  })
  it('a low drive hits the wall; lofted or curled shots get past it', () => {
    const low = rate({ drill: 'freekick', from: spot, aim: { x: 0.3, y: 0.1 }, power: 0.75, curl: 0.95 * 0 })
    expect(low.wall).toBeGreaterThan(0.2)
    const lofted = rate({ drill: 'freekick', from: spot, aim: { x: 1.6, y: 1 }, power: 0.7, curl: 0 })
    const curled = rate({ drill: 'freekick', from: spot, aim: { x: 1.5, y: 0.5 }, power: 0.7, curl: 0.9 })
    expect(lofted.goal).toBeGreaterThan(0.25)
    expect(curled.goal).toBeGreaterThan(0.25)
  })
  it('spots are seeded and within shooting range', () => {
    expect(freeKickSpot('a', 1)).toEqual(freeKickSpot('a', 1))
    for (let i = 0; i < 20; i++) {
      const s = freeKickSpot('s' + i, i)
      expect(Math.abs(s.x)).toBeLessThanOrEqual(2.2)
      expect(s.z).toBeGreaterThanOrEqual(1.7)
    }
  })
})

describe('dodging shots', () => {
  const balls = barrage('x', 0.5)
  const drive: Incoming = { kind: 'drive', shooter: 2, at: 3, flight: 1, lock: 1, lead: 0, offset: 0 }
  it('a fixed number of balls, in order, seeded, never two strikes from one shooter within a second', () => {
    expect(balls).toHaveLength(BALLS)
    expect(barrage('x', 0.5)).toEqual(balls)
    for (let i = 1; i < balls.length; i++) expect(balls[i].at).toBeGreaterThanOrEqual(balls[i - 1].at)
    expect(balls[balls.length - 1].at).toBeGreaterThan(20) // a proper round, not a quick one
    for (const a of balls) for (const b of balls) if (a !== b && a.shooter === b.shooter) expect(Math.abs(strikeAt(a) - strikeAt(b))).toBeGreaterThanOrEqual(1)
    expect(strikeAt(balls[0])).toBeGreaterThan(1) // time to read the first one
    expect(balls.slice(0, 3).map((b) => b.kind)).toEqual(['drive', 'drive', 'lob'])
  })
  it('doubles: two shooters strike together, the second covering the side you would escape to', () => {
    let doubles = 0
    for (let i = 0; i < 50; i++) {
      const bs = barrage('d' + i, 0.5)
      for (let j = 1; j < bs.length; j++) {
        if (bs[j].at !== bs[j - 1].at) continue
        doubles++
        expect(bs[j].shooter).not.toBe(bs[j - 1].shooter)
        expect(strikeAt(bs[j])).toBe(strikeAt(bs[j - 1]))
        expect(Math.abs(bs[j].offset)).toBeGreaterThanOrEqual(KINDS[bs[j].kind].radius * 2)
      }
    }
    expect(doubles).toBeGreaterThan(100)
  })
  it('a curler commits late; a drive and a lob are aimed when struck', () => {
    for (const b of balls) expect(lockAt(b)).toBeCloseTo(b.kind === 'curl' ? b.at - KINDS.curl.lock! : strikeAt(b))
  })
  it('aims stay on your line and a sharp shooter leads a moving player', () => {
    expect(aimFor({ ...drive, lead: 0.5 }, 0, 4)).toBeCloseTo(2 > RANGE ? RANGE : 2)
    expect(aimFor({ ...drive, lead: 0 }, 1, 4)).toBe(1)
    expect(Math.abs(aimFor({ ...drive, offset: 3 }, 1.5, 0))).toBeLessThanOrEqual(RANGE)
  })
  it('the flight starts at the shooter and ends at the target on your line', () => {
    for (const kind of ['drive', 'curl', 'lob'] as const) {
      const b = { ...drive, kind }
      const s = incomingAt(b, 0.7, 0)
      expect(s[0]).toBeCloseTo(SHOOTERS[2].x)
      const e = incomingAt(b, 0.7, 1)
      expect(e[0]).toBeCloseTo(0.7)
      expect(e[1]).toBeCloseTo(KINDS[kind].y)
      expect(e[2]).toBeLessThan(RUNNER_Z)
    }
  })
  it('standing in the ring gets you hit; stepping out dodges; just out is a close call', () => {
    const r = newRunner()
    expect(judgeBall(drive, 0.1, r, 3)).toBe('hit')
    r.x = KINDS.drive.radius + CLOSE / 2
    expect(judgeBall(drive, 0, r, 3)).toBe('close')
    r.x = 1.5
    expect(judgeBall(drive, 0, r, 3)).toBe('dodged')
  })
  it('a jump clears a low drive but not a curler or a lob', () => {
    const r = newRunner()
    expect(jump(r, 2.7)).toBe(true)
    expect(heightAt(r, 3)).toBeGreaterThan(JUMP.clear)
    expect(judgeBall(drive, 0, r, 3)).toBe('jumped')
    expect(judgeBall({ ...drive, kind: 'curl' }, 0, r, 3)).toBe('hit')
    expect(judgeBall({ ...drive, kind: 'lob' }, 0, r, 3)).toBe('hit')
    expect(jump(r, 2.9)).toBe(false) // no double jump
  })
  it('a jump pressed just before you can jump is kept, an earlier one is not', () => {
    const ready = 2.7 + JUMP.time + JUMP.rest
    const early = newRunner()
    jump(early, 2.7)
    expect(jump(early, ready - JUMP_BUFFER / 2)).toBe(false) // still landing: queued
    stepRunner(early, 0, ready - 0.001, 0.01)
    expect(early.jumpAt).toBe(2.7) // not yet
    stepRunner(early, 0, ready + 0.001, 0.01)
    expect(early.jumpAt).toBeCloseTo(ready + 0.001) // happened as soon as allowed
    const tooEarly = newRunner()
    jump(tooEarly, 2.7)
    jump(tooEarly, ready - JUMP_BUFFER * 3)
    stepRunner(tooEarly, 0, ready + 0.001, 0.01)
    expect(tooEarly.jumpAt).toBe(2.7) // pressed too long ago: dropped
    const down = newRunner()
    knockDown(down, 1)
    jump(down, 1 + STAGGER - JUMP_BUFFER / 2)
    stepRunner(down, 0, 1 + STAGGER + 0.001, 0.01)
    expect(down.jumpAt).toBeGreaterThan(1) // a press just before getting up counts
    knockDown(down, 5)
    expect(down.queued).toBe(-9) // a hit clears the queue
  })
  it('you speed up and slow down like a person, stop where you aim, stay on the pitch, and cannot move while knocked down', () => {
    const dt = 1 / 60
    const r = newRunner()
    stepRunner(r, 9, 0, dt)
    expect(r.vx).toBeLessThan(MOVE_SPEED * 0.2) // no instant top speed
    let t = dt
    while (r.vx < MOVE_SPEED * 0.95 && t < 1) stepRunner(r, 9, (t += dt), dt)
    expect(t).toBeGreaterThan(FEEL.accelTime * 0.8)
    expect(t).toBeLessThan(FEEL.accelTime * 1.3)
    for (let i = 0; i < 120; i++) stepRunner(r, 9, (t += dt), dt)
    expect(r.x).toBe(RANGE)
    expect(r.vx).toBe(0)
    // brakes onto a target instead of overshooting it
    const s = newRunner()
    let peak = 0
    for (let i = 0; i < 120; i++) {
      stepRunner(s, 1, i * dt, dt)
      peak = Math.max(peak, s.x)
    }
    expect(s.x).toBeCloseTo(1, 3)
    expect(peak).toBeLessThanOrEqual(1 + 1e-9)
    // letting go at full speed: stops within a short distance, where stopPoint said
    const f = newRunner()
    f.vx = MOVE_SPEED
    const stop = stopPoint(f)
    let stopped = 0
    for (let i = 0; i < 60; i++) {
      stepRunner(f, null, i * dt, dt)
      if (!stopped && f.vx === 0) stopped = (i + 1) * dt
    }
    expect(f.x).toBeCloseTo(stop, 1)
    expect(stopped).toBeCloseTo(FEEL.stopTime, 1)
    expect(stop).toBeCloseTo((MOVE_SPEED * FEEL.stopTime) / 2, 2)
    // half a push is half the top speed
    const h = newRunner()
    for (let i = 0; i < 30; i++) stepRunner(h, -9, i * dt, dt, 0.5)
    expect(Math.abs(h.vx)).toBeCloseTo(MOVE_SPEED / 2, 5)
    knockDown(r, 5)
    stepRunner(r, -9, 5 + STAGGER / 2, dt)
    expect(r.x).toBe(RANGE)
    stepRunner(r, -9, 5 + STAGGER + 0.01, dt)
    expect(r.x).toBeLessThan(RANGE)
  })
  it('a better club shoots faster and curls more', () => {
    let slow = 0, fast = 0, curlLow = 0, curlHigh = 0
    for (let i = 0; i < 200; i++) {
      const a = barrage('s' + i, 0.1), b = barrage('s' + i, 0.9)
      slow += a[a.length - 1].at
      fast += b[b.length - 1].at
      curlLow += a.filter((x) => x.kind === 'curl').length
      curlHigh += b.filter((x) => x.kind === 'curl').length
    }
    expect(fast).toBeLessThan(slow)
    expect(curlHigh).toBeGreaterThan(curlLow)
  })
})

describe('results and the career', () => {
  it('scores and outcome tiers', () => {
    const r = drillResult('penalty', ['goal', 'goal', 'saved'])
    expect(r).toEqual({ drill: 'penalty', made: 2, of: KICKS, score: 75 })
    expect(outcomeIndex(r)).toBe(0)
    expect(outcomeIndex(drillResult('penalty', ['goal', 'wide', 'saved']))).toBe(1)
    expect(outcomeIndex(drillResult('freekick', ['wall', 'wide', 'saved']))).toBe(2)
    const run = (avoided: number) => drillResult('dribble', [...Array<'dodged'>(avoided).fill('dodged'), ...Array<'hit'>(BALLS - avoided).fill('hit')])
    expect(outcomeIndex(run(BALLS - 3))).toBe(0)
    expect(outcomeIndex(run(Math.round(BALLS * 0.65)))).toBe(1)
    expect(outcomeIndex(run(Math.round(BALLS * 0.4)))).toBe(2)
    expect(drillResult('dribble', ['close', 'hit']).of).toBe(BALLS)
  })
  it('the computer plays the same seed the same way, and a better player does better', () => {
    expect(autoPlay('penalty', TRAINING_SKILL, 'a')).toEqual(autoPlay('penalty', TRAINING_SKILL, 'a'))
    for (const drill of ['penalty', 'freekick', 'dribble'] as const) {
      let good = 0, bad = 0
      for (let i = 0; i < 300; i++) {
        good += autoPlay(drill, skillOf({ form: 95, fans: 50, rep: 90 }, 2), 's' + i).score
        bad += autoPlay(drill, skillOf({ form: 15, fans: 50, rep: 10 }, 5, 'defender'), 's' + i).score
      }
      expect(good, drill).toBeGreaterThan(bad)
    }
  }, 30_000) // 1,800 simulated drills: about 3 s alone, longer when the whole suite runs in parallel
})
