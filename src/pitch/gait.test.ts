import { describe, expect, it } from 'vitest'
import { advance, gait, slip } from './gait'

describe('gait', () => {
  it('stands still, jogs, then sprints as speed rises', () => {
    expect(gait(0).run).toBe(0)
    expect(gait(1).run).toBe(1)
    expect(gait(1).sprint).toBe(0)
    expect(gait(5).sprint).toBe(1)
  })
  it('turns the body toward the run so the planted foot barely slides at running speed', () => {
    for (const v of [2, 3.5, 5]) expect(slip(v, gait(v).turn)).toBeLessThan(0.15)
    // the old way: body turned 0.55 rad at most, legs faced the shooters
    expect(slip(5, 0.55)).toBeGreaterThan(0.4)
  })
  it('advances the stride by the distance covered, not by the clock', () => {
    expect(advance(0, 0, 1)).toBe(0)
    const a = advance(0, 2, 0.1), b = advance(0, 4, 0.1)
    expect(b).toBeGreaterThan(a)
  })
})
