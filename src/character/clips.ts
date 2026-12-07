import { BODY, addPose, blend, mirror, solve, type Joint, type Pose, type V3 } from './rig'

/**
 * Animations as a few exaggerated key poses, eased or splined between, instead of motion-captured curves.
 * Every clip works on every build (same skeleton). Pose values follow the conventions in rig.ts.
 *
 * Names kept from the earlier figure (Idle_Loop, Jog_Fwd_Loop, Sitting_Idle_Loop ...) so scenes keep working; the keeper set
 * (GK_*) is new: ready, dives left and right (high and low), high and low saves, a catch and the recovery.
 */
export type Clip = {
  dur: number
  loop: boolean
  /** 'spline' for cycles (smooth through every key), 'ease' for pose-to-pose (settles on each key) */
  interp: 'spline' | 'ease'
  keys: [number, Pose][] // time 0..1 of the clip, pose
  /** keep the lowest sole on the grass (walking and running: no floating, no sinking) */
  ground?: boolean
}

// ---------- pose builders ----------
/** Both arms: upper arm forward (x) and out (z), elbow bend, palm turn. Mirrored for the right arm. */
const arms = (ux: number, uz: number, fx: number, fy = 0): Pose => ({
  'upper_arm.L': [ux, 0, uz], 'upper_arm.R': [ux, 0, -uz], 'forearm.L': [fx, fy, 0], 'forearm.R': [fx, -fy, 0],
})
const arm = (side: 'L' | 'R', ux: number, uz: number, fx: number, fy = 0, twist = 0): Pose => {
  const m = side === 'L' ? 1 : -1
  return { [`upper_arm.${side}`]: [ux, twist * m, uz * m], [`forearm.${side}`]: [fx, fy * m, 0] } as Pose
}
const leg = (side: 'L' | 'R', tx: number, tz: number, sx: number, fx = 0): Pose => {
  const m = side === 'L' ? 1 : -1
  return { [`thigh.${side}`]: [tx, 0, tz * m], [`shin.${side}`]: [sx, 0, 0], [`foot.${side}`]: [fx, 0, 0] } as Pose
}
const legs = (tx: number, tz: number, sx: number, fx = 0): Pose => ({ ...leg('L', tx, tz, sx, fx), ...leg('R', tx, tz, sx, fx) })
const P = (...parts: Pose[]): Pose => parts.reduce((a, b) => ({ ...a, ...b, lift: b.lift ?? a.lift }), {})
const J = (j: Joint, v: V3): Pose => ({ [j]: v }) as Pose
const lift = (x: number, y: number, z = 0): Pose => ({ lift: [x, y, z] })

/** Standing: arms hang a little out so the mittens clear the hips. */
export const STAND: Pose = P(arms(0.04, 0.17, 0.22), legs(0, 0.02, 0.04, -0.04))

// ---------- cycles ----------
function cycle(dur: number, contact: Pose, passing: Pose): Clip {
  return { dur, loop: true, interp: 'spline', ground: true, keys: [[0, contact], [0.25, passing], [0.5, mirror(contact)], [0.75, mirror(passing)]] }
}
/** Left foot just landed in front, right leg behind; arms opposite. */
const JOG_CONTACT = P(
  leg('L', -0.5, 0.02, 0.2, -0.15), leg('R', 0.55, 0.02, 1.15, 0.35),
  arm('L', 0.55, 0.12, 1.35, 0.3), arm('R', -0.55, 0.12, 1.45, 0.3),
  J('spine.002', [0.1, 0.1, 0]), J('spine.003', [0.04, 0.08, 0]), J('head', [-0.1, -0.15, 0]), lift(0, -0.03),
)
const JOG_PASS = P(
  leg('L', 0.18, 0.02, 0.15, 0.1), leg('R', -0.25, 0.02, 1.55, 0.2),
  arm('L', 0.05, 0.12, 1.35, 0.3), arm('R', -0.05, 0.12, 1.4, 0.3),
  J('spine.002', [0.12, 0, 0]), J('spine.003', [0.04, 0, 0]), J('head', [-0.12, 0, 0]), lift(0, 0.01),
)
const SPRINT_CONTACT = P(
  leg('L', -0.86, 0.02, 0.34, -0.24), leg('R', 0.9, 0.02, 1.5, 0.5),
  arm('L', 0.85, 0.1, 1.5, 0.3), arm('R', -0.95, 0.1, 1.6, 0.3),
  J('spine.002', [0.22, 0.12, 0]), J('spine.003', [0.08, 0.1, 0]), J('head', [-0.25, -0.18, 0]), lift(0, -0.035),
)
const SPRINT_PASS = P(
  leg('L', 0.3, 0.02, 0.35, 0.2), leg('R', -0.55, 0.02, 2.0, 0.3),
  arm('L', 0.1, 0.1, 1.5, 0.3), arm('R', -0.1, 0.1, 1.55, 0.3),
  J('spine.002', [0.25, 0, 0]), J('spine.003', [0.08, 0, 0]), J('head', [-0.28, 0, 0]), lift(0, 0.02),
)
const WALK_CONTACT = P(
  leg('L', -0.35, 0.02, 0.05, -0.15), leg('R', 0.3, 0.02, 0.2, 0.15),
  arm('L', 0.3, 0.15, 0.3), arm('R', -0.3, 0.15, 0.45),
  J('spine.003', [0, 0.06, 0]), lift(0, -0.012),
)
const WALK_PASS = P(leg('L', 0.05, 0.02, 0.05), leg('R', -0.15, 0.02, 0.6, 0.1), arms(0, 0.15, 0.35), lift(0, 0.005))

// ---------- keeper ----------
/** Knees bent, weight forward, gloves up and open toward the shooter. */
const GK_READY = P(
  legs(-0.45, 0.22, 0.7, -0.25), J('spine.002', [0.28, 0, 0]), J('spine.003', [0.08, 0, 0]), J('head', [-0.3, 0, 0]),
  arms(-0.75, 0.5, 1.05, 0.9), J('hand.L', [0.35, 0, 0]), J('hand.R', [0.35, 0, 0]), lift(0, -0.085),
)
/** Dive to the keeper's left (+x): load, take off from the left leg, stretch flat in the air, land on the side. */
function dive(high: boolean): Clip {
  const roll = high ? -1.05 : -1.4 // hips roll: body tips over to his left
  const load = P(
    leg('L', -0.55, 0.45, 1.0, -0.2), leg('R', -0.3, 0.15, 0.6, -0.2), J('spine.002', [0.25, 0, -0.15]), J('head', [-0.25, 0, 0]),
    arms(-0.9, 0.55, 1.0, 0.9), lift(0.05, -0.12),
  )
  const stretch = P(
    { hips: [0.1, 0, roll] }, leg('L', 0.1, 0.12, 0.15, 0.4), leg('R', 0.15, 0.05, 0.45, 0.4),
    J('spine.002', [0, 0, -0.1]), J('spine.003', [-0.05, 0.1, -0.1]), J('head', [-0.15, 0.2, -0.25]),
    // both arms past the head toward the ball, a little in front of it so they never cross the face
    arm('L', -0.3, 3.2, 0.1, 0.9), arm('R', -0.45, -2.95, 0.12, 0.9), J('hand.L', [0.3, 0, 0]), J('hand.R', [0.3, 0, 0]),
    lift(0.12, high ? 0.12 : -0.1),
  )
  const land = P(
    { hips: [0.05, 0, -1.5] }, leg('L', -0.2, 0.05, 0.5, 0.3), leg('R', -0.5, 0.05, 1.0, 0.3),
    J('spine.002', [0.15, 0, 0]), J('spine.003', [0.05, 0, 0]), J('head', [0, 0.2, -0.35]),
    arm('L', -0.6, 2.5, 0.5, 0.9), arm('R', -1.2, -0.6, 1.3, 0.9), lift(0.3, -0.36),
  )
  return { dur: 0.9, loop: false, interp: 'ease', keys: [[0, GK_READY], [0.14, load], [0.42, stretch], [0.62, stretch], [0.9, land], [1, land]] }
}
const GK_HIGH: Clip = {
  dur: 0.8, loop: false, interp: 'ease',
  keys: [
    [0, GK_READY],
    [0.2, P(legs(-0.7, 0.18, 1.2, -0.2), J('spine.002', [0.3, 0, 0]), arms(0.4, 0.45, 0.6), lift(0, -0.13))],
    [0.5, P(leg('L', -0.6, 0.08, 1.2, 0.3), leg('R', 0.05, 0.05, 0.3, 0.4), J('spine.002', [-0.08, 0, 0]), J('head', [-0.35, 0, 0]),
      arm('L', -0.3, 2.85, 0.1, 0.9), arm('R', -0.3, 2.85, 0.1, 0.9), J('hand.L', [0.3, 0, 0]), J('hand.R', [0.3, 0, 0]), lift(0, 0.18))],
    [0.7, P(leg('L', -0.6, 0.08, 1.2, 0.3), leg('R', 0.05, 0.05, 0.3, 0.4), J('head', [-0.35, 0, 0]),
      arm('L', -0.3, 2.85, 0.1, 0.9), arm('R', -0.3, 2.85, 0.1, 0.9), lift(0, 0.18))],
    [1, P(legs(-0.5, 0.15, 0.9, -0.2), J('spine.002', [0.2, 0, 0]), arms(-1.2, 0.3, 1.2, 0.6), lift(0, -0.08))],
  ],
}
/** Low ball straight at him: drop, knees together, gloves scoop it in front of the feet. */
const GK_LOW: Clip = {
  dur: 0.6, loop: false, interp: 'ease',
  keys: [
    [0, GK_READY],
    [0.45, P(legs(-1.0, 0.12, 1.9, -0.6), J('spine.002', [0.75, 0, 0]), J('spine.003', [0.2, 0, 0]), J('head', [-0.45, 0, 0]),
      arms(-0.55, 0.22, 0.25, 1.0), J('hand.L', [0.5, 0, 0]), J('hand.R', [0.5, 0, 0]), lift(0, -0.25, -0.04))],
    [1, P(legs(-1.0, 0.12, 1.9, -0.6), J('spine.002', [0.75, 0, 0]), J('spine.003', [0.2, 0, 0]), J('head', [-0.45, 0, 0]),
      arms(-0.55, 0.22, 0.25, 1.0), J('hand.L', [0.5, 0, 0]), J('hand.R', [0.5, 0, 0]), lift(0, -0.25, -0.04))],
  ],
}
/** Ball at the chest: gloves meet in front, then pull it in. */
const CATCH_IN = P(legs(-0.3, 0.1, 0.5, -0.15), J('spine.002', [0.25, 0, 0]), J('head', [0.1, 0, 0]), arms(-1.15, 0.12, 1.65, 1.2), lift(0, -0.05))
const GK_CATCH: Clip = {
  dur: 0.6, loop: false, interp: 'ease',
  keys: [
    [0, GK_READY],
    [0.4, P(legs(-0.4, 0.15, 0.6, -0.2), J('spine.002', [0.15, 0, 0]), J('head', [-0.2, 0, 0]), arms(-1.35, 0.18, 0.55, 1.2), J('hand.L', [0.4, 0, 0]), J('hand.R', [0.4, 0, 0]), lift(0, -0.06))],
    [0.75, CATCH_IN],
    [1, CATCH_IN],
  ],
}
/** From lying on his left side (the end of a dive) back to the ready stance. */
function recover(): Clip {
  const lying = dive(true).keys[4][1]
  return {
    dur: 1.1, loop: false, interp: 'ease',
    keys: [
      [0, lying],
      [0.3, P({ hips: [0.4, 0, -0.9] }, leg('L', -1.2, 0.1, 2.1, 0.3), leg('R', -0.9, 0.2, 1.6), J('spine.002', [0.4, 0, 0.2]),
        arm('L', -0.3, 0.9, 0.4), arm('R', -0.9, 0.3, 1.0), lift(0.2, -0.27))],
      [0.6, P(leg('L', -1.3, 0.15, 2.3, -0.5), leg('R', -0.6, 0.2, 1.2, -0.3), J('spine.002', [0.6, 0, 0]), arms(-0.6, 0.35, 0.8, 0.5), lift(0.05, -0.2))],
      [1, GK_READY],
    ],
  }
}

// ---------- everyone ----------
const JUMP_CROUCH = P(legs(-0.7, 0.04, 1.3, -0.4), J('spine.002', [0.35, 0, 0]), arms(0.55, 0.2, 0.5), lift(0, -0.13))
const JUMP_AIR = P(leg('L', -0.55, 0.04, 1.0, 0.4), leg('R', -0.35, 0.04, 0.8, 0.4), J('spine.002', [-0.05, 0, 0]), arms(0.1, 0.35, 0.5), lift(0, 0.12))
const SIT = P(legs(-1.55, 0.06, 1.55, -0.05), J('spine.002', [-0.05, 0, 0]), arms(-0.35, 0.12, 0.9, 0.4), lift(0, -0.21, -0.18))
/** A wall player protecting himself: both mittens in front of the groin. */
const WALL = P(STAND, arms(-0.3, -0.1, 0.8, 0.5), J('hand.L', [0.3, 0, 0]), J('hand.R', [0.3, 0, 0]), J('head', [0.08, 0, 0]))
const KNEEL = P(leg('L', -1.5, 0.08, 1.55, 0), leg('R', 0.1, 0.06, 1.65, 0.9), J('spine.002', [0.45, 0, 0]), J('head', [0.3, 0, 0]), arms(-0.95, 0.15, 0.55, 0.6), lift(0, -0.25, -0.02))

export const CLIPS: Record<string, Clip> = {
  Idle_Loop: {
    dur: 2.5, loop: true, interp: 'spline',
    keys: [
      [0, P(STAND, J('spine.002', [0.01, 0, 0.02]), lift(0, 0, 0))],
      [0.5, P(STAND, arms(0.02, 0.2, 0.25), J('spine.002', [-0.02, 0, -0.02]), J('head', [-0.03, 0.05, 0]), lift(0, 0.004))],
    ],
  },
  Walk_Loop: cycle(1.1, WALK_CONTACT, WALK_PASS),
  Jog_Fwd_Loop: cycle(0.78, JOG_CONTACT, JOG_PASS),
  Sprint_Loop: cycle(0.62, SPRINT_CONTACT, SPRINT_PASS),
  Jump_Loop: { dur: 1.0, loop: true, interp: 'ease', keys: [[0, STAND], [0.18, JUMP_CROUCH], [0.3, JUMP_AIR], [0.55, JUMP_AIR], [0.72, JUMP_CROUCH], [1, STAND]] },
  Dance_Loop: {
    dur: 1.0, loop: true, interp: 'spline',
    keys: [
      [0, P(legs(-0.15, 0.08, 0.35), arm('L', -0.6, 1.2, 1.2), arm('R', 0.3, 0.3, 1.2), J('spine.002', [0, 0.25, 0.12]), J('head', [0, -0.2, 0.15]), lift(0.02, -0.03))],
      [0.5, P(legs(-0.15, 0.08, 0.35), arm('R', -0.6, 1.2, 1.2), arm('L', 0.3, 0.3, 1.2), J('spine.002', [0, -0.25, -0.12]), J('head', [0, 0.2, -0.15]), lift(-0.02, -0.03))],
    ],
  },
  Sitting_Idle_Loop: { dur: 1.7, loop: true, interp: 'spline', keys: [[0, SIT], [0.5, P(SIT, J('spine.002', [-0.03, 0, 0]), J('head', [0.04, 0, 0]))]] },
  Sitting_Talking_Loop: {
    dur: 2.9, loop: true, interp: 'spline',
    keys: [
      [0, P(SIT, arm('L', -0.7, 0.2, 1.4, 0.8), arm('R', -0.5, 0.15, 1.2, 0.5))],
      [0.33, P(SIT, arm('L', -0.5, 0.15, 1.1, 0.5), arm('R', -0.8, 0.25, 1.5, 0.9), J('head', [0, 0.15, 0.05]))],
      [0.66, P(SIT, arm('L', -0.8, 0.3, 1.5, 0.9), arm('R', -0.45, 0.15, 1.1, 0.4), J('head', [0.05, -0.1, 0]))],
    ],
  },
  Hit_Chest: {
    dur: 0.6, loop: false, interp: 'ease',
    keys: [[0, STAND], [0.25, P(legs(-0.25, 0.08, 0.4), J('spine.002', [-0.45, 0, 0]), J('spine.003', [-0.2, 0, 0]), J('head', [-0.3, 0, 0]), arms(-0.7, 0.9, 0.6), lift(0, -0.04, -0.04))], [1, STAND]],
  },
  Fixing_Kneeling: { dur: 5.2, loop: true, interp: 'spline', keys: [[0, KNEEL], [0.5, P(KNEEL, arms(-1.05, 0.12, 0.7, 0.6))]] },
  // keeper
  GK_Ready: { dur: 1.0, loop: true, interp: 'spline', keys: [[0, GK_READY], [0.5, P(GK_READY, lift(0, -0.1))]] },
  GK_Dive_L: dive(false),
  GK_Dive_R: mirrorClip(dive(false)),
  GK_DiveHigh_L: dive(true),
  GK_DiveHigh_R: mirrorClip(dive(true)),
  GK_High: GK_HIGH,
  GK_Low: GK_LOW,
  GK_Catch: GK_CATCH,
  GK_Recover_L: recover(),
  GK_Recover_R: mirrorClip(recover()),
  // free-kick wall: hands cupped in front, a little hop
  Wall_Jump: {
    dur: 0.6, loop: false, interp: 'ease',
    keys: [[0, WALL], [0.45, P(WALL, legs(-0.4, 0.03, 0.8, 0.35), J('spine.002', [0.1, 0, 0]), J('head', [0.15, 0, 0]))], [1, WALL]],
  },
  Wall_Idle: { dur: 2.0, loop: true, interp: 'spline', keys: [[0, WALL], [0.5, P(WALL, lift(0, 0.004))]] },
}
function mirrorClip(c: Clip): Clip {
  return { ...c, keys: c.keys.map(([t, p]) => [t, mirror(p)]) }
}

// ---------- sampling ----------
const smooth = (t: number) => t * t * (3 - 2 * t)
/** The pose of a clip at `time` seconds (looped clips wrap, others hold their last pose). */
export function sample(c: Clip, time: number): Pose {
  const p = raw(c, time)
  return c.ground ? grounded(p) : p
}
/** Shift the pelvis up or down so the lowest sole touches y = 0. */
export function grounded(p: Pose): Pose {
  const s = solve(p)
  const low = Math.min(s['foot.L'][1] - BODY.ankle, s['foot.R'][1] - BODY.ankle, s['toe.L'][1] - 0.02, s['toe.R'][1] - 0.02)
  const l = p.lift ?? [0, 0, 0]
  return { ...p, lift: [l[0], l[1] - low, l[2]] }
}
function raw(c: Clip, time: number): Pose {
  let u = time / c.dur
  u = c.loop ? ((u % 1) + 1) % 1 : Math.max(0, Math.min(1, u))
  const k = c.keys
  const n = k.length
  if (n === 1) return k[0][1]
  let i = k.findIndex((key, j) => j === n - 1 || (u >= key[0] && u < k[j + 1][0]))
  if (i < 0) i = n - 1
  if (!c.loop && i === n - 1) return k[n - 1][1]
  const t0 = k[i][0]
  const t1 = i === n - 1 ? 1 + k[0][0] : k[i + 1][0]
  const a = k[i][1], b = i === n - 1 ? k[0][1] : k[i + 1][1]
  const w = (u - t0) / (t1 - t0 || 1)
  if (c.interp === 'ease' || n < 3) return blend(a, b, c.interp === 'ease' ? smooth(w) : smooth(w))
  // Catmull-Rom through the neighbouring keys (wrapping for loops)
  const prev = k[(i - 1 + n) % n][1], next = k[(i + 2) % n][1]
  const w2 = w * w, w3 = w2 * w
  const c0 = -0.5 * w3 + w2 - 0.5 * w, c1 = 1.5 * w3 - 2.5 * w2 + 1, c2 = -1.5 * w3 + 2 * w2 + 0.5 * w, c3 = 0.5 * w3 - 0.5 * w2
  return weighted([[prev, c0], [a, c1], [b, c2], [next, c3]])
}
function weighted(items: [Pose, number][]): Pose {
  let out: Pose = {}
  for (const [p, w] of items) out = addPose(out, scale(p, w))
  return out
}
function scale(p: Pose, w: number): Pose {
  const out: Pose = {}
  for (const [k, v] of Object.entries(p)) (out as Record<string, V3>)[k] = [v[0] * w, v[1] * w, v[2] * w]
  return out
}

/**
 * How fast the planted foot moves back at normal playback (figure heights per second), measured with forward kinematics:
 * the gait advances the cycle by the distance covered, so with this number the foot on the ground does not slide.
 */
export function footSpeed(name: string): number {
  const c = CLIPS[name]
  const N = 240
  const feet = Array.from({ length: N }, (_, i) => solve(sample(c, (i / N) * c.dur))['foot.L'])
  const low = Math.min(...feet.map((f) => f[1]))
  let dist = 0, time = 0
  for (let i = 0; i < N; i++) {
    const a = feet[i], b = feet[(i + 1) % N]
    if (a[1] < low + 0.03 && b[1] < low + 0.03 && b[2] < a[2]) {
      dist += a[2] - b[2]
      time += c.dur / N
    }
  }
  return time ? dist / time : 0
}
