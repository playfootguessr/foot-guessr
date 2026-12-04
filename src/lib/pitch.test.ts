import { describe, expect, it } from 'vitest'
import {
  DEFENDERS, GOAL, KICKS, PENALTY_SPOT, SHADOW, TRAINING_SKILL, WALL, autoPlay, ballAt, defenderLane, dribbleCourse, drillResult, freeKickSpot, judgeDuel,
  laneAt, outcomeIndex, powerAt, resolveShot, skillOf, wallFor, type Aim, type Shot, type ShotResult, type Skill,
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

describe('dribbling', () => {
  const course = dribbleCourse('x', 0.5)
  it('six defenders, each later than the last', () => {
    expect(course).toHaveLength(DEFENDERS)
    for (let i = 1; i < course.length; i++) expect(course[i].at).toBeGreaterThan(course[i - 1].at + 1)
    expect(dribbleCourse('x', 0.5)).toEqual(course)
  })
  it('a lane change counts once you have moved across', () => {
    expect(laneAt([{ t: 1, lane: 0 }], 1.05)).toBe(1)
    expect(laneAt([{ t: 1, lane: 0 }], 1.5)).toBe(0)
  })
  it('stepping out of his lane dodges him; staying gets you tackled; a skill move in time beats him', () => {
    const d = { lane: 1 as const, at: 3, shadow: false }
    expect(judgeDuel(d, [], [])).toBe('tackled')
    expect(judgeDuel(d, [{ t: 2.5, lane: 2 }], [])).toBe('dodged')
    expect(judgeDuel(d, [], [2.7])).toBe('skill')
    expect(judgeDuel(d, [], [1.5])).toBe('tackled')
  })
  it('a shadowing defender follows an early move but not a late one', () => {
    const d = { lane: 0 as const, at: 4, shadow: true }
    expect(defenderLane(d, [{ t: 1, lane: 2 }])).toBe(2)
    expect(judgeDuel(d, [{ t: 1, lane: 2 }], [])).toBe('tackled')
    expect(judgeDuel(d, [{ t: 1, lane: 2 }, { t: 4 - SHADOW + 0.2, lane: 1 }], [])).toBe('dodged')
  })
  it('a better club sends more defenders who read your run', () => {
    let low = 0, high = 0
    for (let i = 0; i < 200; i++) {
      low += dribbleCourse('s' + i, 0.2).filter((d) => d.shadow).length
      high += dribbleCourse('s' + i, 0.8).filter((d) => d.shadow).length
    }
    expect(high).toBeGreaterThan(low)
  })
})

describe('results and the career', () => {
  it('scores and outcome tiers', () => {
    const r = drillResult('penalty', ['goal', 'goal', 'saved'])
    expect(r).toEqual({ drill: 'penalty', made: 2, of: KICKS, score: 75 })
    expect(outcomeIndex(r)).toBe(0)
    expect(outcomeIndex(drillResult('penalty', ['goal', 'wide', 'saved']))).toBe(1)
    expect(outcomeIndex(drillResult('freekick', ['wall', 'wide', 'saved']))).toBe(2)
    expect(outcomeIndex(drillResult('dribble', ['skill', 'dodged', 'dodged', 'dodged', 'dodged', 'tackled']))).toBe(0)
    expect(outcomeIndex(drillResult('dribble', ['tackled', 'dodged', 'tackled', 'dodged', 'tackled', 'tackled']))).toBe(2)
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
  })
})
