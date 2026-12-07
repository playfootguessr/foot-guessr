import { describe, expect, it } from 'vitest'
import { CLIPS, footSpeed, sample } from './clips'
import { HAND, HEAD, JOINTS, mirror, solve } from './rig'

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

describe('character clips', () => {
  it('stands on the ground, about 1 tall, facing +z', () => {
    const p = solve(sample(CLIPS.Idle_Loop, 0))
    expect(p['toe.L'][1]).toBeLessThan(0.03)
    expect(p.crown[1]).toBeGreaterThan(0.98)
    expect(p.crown[1]).toBeLessThan(1.1)
    expect(p['toe.L'][2]).toBeGreaterThan(p['foot.L'][2])
    expect(p['hand.L'][0]).toBeGreaterThan(0) // his left is +x
  })
  it('every clip samples to finite numbers at any time', () => {
    for (const c of Object.values(CLIPS)) for (const t of [0, 0.13, c.dur / 2, c.dur, c.dur * 1.7]) {
      const p = sample(c, t)
      for (const j of JOINTS) for (const v of p[j] ?? [0, 0, 0]) expect(Number.isFinite(v)).toBe(true)
    }
  })
  it('right dives mirror left dives', () => {
    const l = solve(sample(CLIPS.GK_Dive_L, 0.42)), r = solve(sample(CLIPS.GK_Dive_R, 0.42))
    expect(r['hand.R'][0]).toBeCloseTo(-l['hand.L'][0], 5)
    expect(r['hand.R'][1]).toBeCloseTo(l['hand.L'][1], 5)
    expect(mirror(mirror(CLIPS.GK_Ready.keys[0][1]))).toEqual(CLIPS.GK_Ready.keys[0][1])
  })
  it('a dive stretches the gloves out past the head toward the ball', () => {
    const p = solve(sample(CLIPS.GK_Dive_L, 0.42))
    expect(p['handTip.L'][0]).toBeGreaterThan(p.head[0] + 0.15)
    expect(p['handTip.R'][0]).toBeGreaterThan(p.head[0] + 0.1)
  })
  it('the gloves stay clear of the head in every keeper pose (no clipping)', () => {
    for (const name of Object.keys(CLIPS).filter((n) => n.startsWith('GK_'))) {
      const c = CLIPS[name]
      for (let i = 0; i <= 20; i++) {
        const p = solve(sample(c, (i / 20) * c.dur))
        const centre = [p.head[0], p.head[1] + HEAD.centre, p.head[2]]
        for (const s of ['handTip.L', 'handTip.R'] as const) expect(dist(p[s], centre), `${name} ${i}`).toBeGreaterThan(Math.max(...HEAD.r) + HAND.centre * 1.25 * HAND.keeper)
      }
    }
  })
  it('sitting puts the pelvis where the scene furniture expects it (seat top about 0.245)', () => {
    const p = solve(sample(CLIPS.Sitting_Idle_Loop, 0))
    expect(p.hips[1]).toBeGreaterThan(0.27)
    expect(p.hips[1]).toBeLessThan(0.31)
    expect(p.hips[2]).toBeLessThan(-0.12)
  })
  it('the run cycles plant the foot and push it back fast enough to keep the stride natural', () => {
    // each cycle at the fastest speed it is used for (jog until 3 heights/s, sprint up to the top speed of 5)
    for (const [n, top] of [['Jog_Fwd_Loop', 3], ['Sprint_Loop', 5]] as const) {
      const v = footSpeed(n)
      expect(v).toBeGreaterThan(0.8)
      // under about 2.8 strides a second, so the legs do not blur
      expect(top / (v * CLIPS[n].dur)).toBeLessThan(2.8)
    }
  })
})
