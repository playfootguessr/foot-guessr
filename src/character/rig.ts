/**
 * The shared character skeleton: 17 joints, no fingers, no twist bones. Pure data (no three.js), so poses and clips can be
 * tested in Vitest. Every body type (keeper, defender, midfielder, striker) uses the same joints, the same lengths and the
 * same clips; builds only change widths, so any animation works on any player.
 *
 * Units: the figure is 1 tall, stands on y = 0 and faces +z. Its left is +x.
 *
 * Pose values are radians per joint, [x, y, z], with one meaning everywhere:
 * - legs and upper arms: x < 0 swings the limb forward (up, for an arm), x > 0 back; z > 0 moves a LEFT limb out to the side
 *   (a right limb goes out with z < 0); y twists along the limb.
 * - shins: x > 0 bends the knee. forearms: x > 0 bends the elbow; y > 0 turns the left palm to the front (the right one with y < 0, as for z).
 * - spine, neck, head: x > 0 leans or nods forward, y > 0 turns toward the figure's left, z > 0 tilts toward its right.
 * - hips: rotates the whole body (legs too) around the pelvis; `lift` moves the pelvis [x, y, z] from its standing place.
 */
export type V3 = [number, number, number]
export const JOINTS = [
  'hips', 'spine.002', 'spine.003', 'neck', 'head',
  'upper_arm.L', 'forearm.L', 'hand.L', 'upper_arm.R', 'forearm.R', 'hand.R',
  'thigh.L', 'shin.L', 'foot.L', 'thigh.R', 'shin.R', 'foot.R',
] as const
export type Joint = (typeof JOINTS)[number]
export type Pose = Partial<Record<Joint, V3>> & { lift?: V3 }

/** Old names from the earlier figure still accepted by scenes. */
export const ALIASES: Record<string, Joint> = { spine: 'spine.002', 'spine.001': 'spine.002', 'spine.004': 'neck', chest: 'spine.003', pelvis: 'hips' }
export const jointName = (n: string): Joint | undefined => {
  const k = (ALIASES[n] ?? n) as Joint
  if ((JOINTS as readonly string[]).includes(k)) return k
  // dotless form, e.g. 'upper_armL'
  return JOINTS.find((j) => j.replace(/\./g, '') === n.replace(/\./g, ''))
}

export const PARENT: Record<Joint, Joint | null> = {
  hips: null, 'spine.002': 'hips', 'spine.003': 'spine.002', neck: 'spine.003', head: 'neck',
  'upper_arm.L': 'spine.003', 'forearm.L': 'upper_arm.L', 'hand.L': 'forearm.L',
  'upper_arm.R': 'spine.003', 'forearm.R': 'upper_arm.R', 'hand.R': 'forearm.R',
  'thigh.L': 'hips', 'shin.L': 'thigh.L', 'foot.L': 'shin.L',
  'thigh.R': 'hips', 'shin.R': 'thigh.R', 'foot.R': 'shin.R',
}

/** Lengths shared by every build (heights in figure units). */
export const BODY = {
  hip: 0.5, // pelvis centre above the ground when standing
  thigh: 0.215,
  shin: 0.23,
  ankle: 0.055, // ankle above the sole
  hipW: 0.07, // hip joints either side of the centre line
  waist: 0.06, // pelvis to waist joint
  chest: 0.13, // waist to chest joint
  shoulderY: 0.1, // chest joint to shoulders
  shoulderW: 0.155,
  neck: 0.105, // chest joint to neck
  headUp: 0.045, // neck to head joint
  upperArm: 0.165,
  forearm: 0.145,
  headR: 0.098,
} as const

/** Where each joint sits in its parent's frame when standing (the rest pose). */
export function restOffset(j: Joint, shoulderScale = 1): V3 {
  const B = BODY
  const s = j.endsWith('.L') ? 1 : -1
  switch (j) {
    case 'hips': return [0, B.hip, 0]
    case 'spine.002': return [0, B.waist, 0]
    case 'spine.003': return [0, B.chest, 0]
    case 'neck': return [0, B.neck, 0]
    case 'head': return [0, B.headUp, 0]
    case 'upper_arm.L': case 'upper_arm.R': return [s * B.shoulderW * shoulderScale, B.shoulderY, 0]
    case 'forearm.L': case 'forearm.R': return [0, -B.upperArm, 0]
    case 'hand.L': case 'hand.R': return [0, -B.forearm, 0]
    case 'thigh.L': case 'thigh.R': return [s * B.hipW, -0.015, 0]
    case 'shin.L': case 'shin.R': return [0, -B.thigh, 0]
    case 'foot.L': case 'foot.R': return [0, -B.shin, 0]
  }
}

/** Pose values to three.js rotations: sign per axis, and rotation order (twist first, then swing, then spread). */
export const SIGN: Partial<Record<Joint, V3>> = { 'forearm.L': [-1, 1, 1], 'forearm.R': [-1, 1, 1] }
export const ORDER: Record<Joint, 'XYZ' | 'ZXY' | 'YXZ'> = Object.fromEntries(
  JOINTS.map((j) => [j, /upper_arm|thigh/.test(j) ? 'ZXY' : /forearm|shin|foot|hand/.test(j) ? 'XYZ' : 'YXZ']),
) as Record<Joint, 'XYZ' | 'ZXY' | 'YXZ'>

// ---------- pose maths ----------
const ZERO: V3 = [0, 0, 0]
export const get = (p: Pose, j: Joint): V3 => p[j] ?? ZERO
/** Linear blend of two poses (weight 0 = a). */
export function blend(a: Pose, b: Pose, w: number): Pose {
  const out: Pose = {}
  for (const j of JOINTS) {
    if (!a[j] && !b[j]) continue
    const x = get(a, j), y = get(b, j)
    out[j] = [x[0] + (y[0] - x[0]) * w, x[1] + (y[1] - x[1]) * w, x[2] + (y[2] - x[2]) * w]
  }
  if (a.lift || b.lift) {
    const x = a.lift ?? ZERO, y = b.lift ?? ZERO
    out.lift = [x[0] + (y[0] - x[0]) * w, x[1] + (y[1] - x[1]) * w, x[2] + (y[2] - x[2]) * w]
  }
  return out
}
/** Add b on top of a (for layering a tweak over a clip). */
export function addPose(a: Pose, b: Pose): Pose {
  const out: Pose = { ...a }
  for (const j of JOINTS) if (b[j]) { const x = get(a, j), y = b[j]!; out[j] = [x[0] + y[0], x[1] + y[1], x[2] + y[2]] }
  if (b.lift) { const x = a.lift ?? ZERO; out.lift = [x[0] + b.lift[0], x[1] + b.lift[1], x[2] + b.lift[2]] }
  return out
}
const swap = (j: Joint): Joint => (j.endsWith('.L') ? (j.slice(0, -1) + 'R') as Joint : j.endsWith('.R') ? (j.slice(0, -1) + 'L') as Joint : j)
/** The same pose for the other side: left and right swapped, sideways turns and tilts reversed. */
export function mirror(p: Pose): Pose {
  const out: Pose = {}
  for (const j of JOINTS) if (p[j]) { const [x, y, z] = p[j]!; out[swap(j)] = [x, -y, -z] }
  if (p.lift) out.lift = [-p.lift[0], p.lift[1], p.lift[2]]
  return out
}

// ---------- forward kinematics (pure), for measuring reach, feet and clearances in tests ----------
type M = number[] // 3x3 row-major
const mul = (a: M, b: M): M => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]))
const rx = (t: number): M => [1, 0, 0, 0, Math.cos(t), -Math.sin(t), 0, Math.sin(t), Math.cos(t)]
const ry = (t: number): M => [Math.cos(t), 0, Math.sin(t), 0, 1, 0, -Math.sin(t), 0, Math.cos(t)]
const rz = (t: number): M => [Math.cos(t), -Math.sin(t), 0, Math.sin(t), Math.cos(t), 0, 0, 0, 1]
const app = (m: M, v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]
/** The three.js rotation a pose value becomes (same sign and order rules the actor uses). */
export function jointRotation(j: Joint, v: V3): V3 {
  const s = SIGN[j] ?? [1, 1, 1]
  return [v[0] * s[0], v[1] * s[1], v[2] * s[2]]
}
function matrix(j: Joint, v: V3): M {
  const [x, y, z] = jointRotation(j, v)
  const o = ORDER[j]
  return o === 'XYZ' ? mul(mul(rx(x), ry(y)), rz(z)) : o === 'ZXY' ? mul(mul(rz(z), rx(x)), ry(y)) : mul(mul(ry(y), rx(x)), rz(z))
}
/** World position of every joint (and the hand and foot centres) for a pose, root at the origin facing +z. */
export function solve(p: Pose, shoulderScale = 1): Record<Joint | 'handTip.L' | 'handTip.R' | 'toe.L' | 'toe.R' | 'crown', V3> {
  const rot = {} as Record<Joint, M>
  const pos = {} as Record<string, V3>
  for (const j of JOINTS) {
    const par = PARENT[j]
    const off = restOffset(j, shoulderScale)
    const base: V3 = j === 'hips' && p.lift ? [off[0] + p.lift[0], off[1] + p.lift[1], off[2] + p.lift[2]] : off
    const R = matrix(j, get(p, j))
    if (!par) { pos[j] = base; rot[j] = R; continue }
    const o = app(rot[par], base)
    pos[j] = [pos[par][0] + o[0], pos[par][1] + o[1], pos[par][2] + o[2]]
    rot[j] = mul(rot[par], R)
  }
  const at = (j: Joint, v: V3): V3 => { const o = app(rot[j], v); return [pos[j][0] + o[0], pos[j][1] + o[1], pos[j][2] + o[2]] }
  pos['handTip.L'] = at('hand.L', [0, -HAND.centre, 0])
  pos['handTip.R'] = at('hand.R', [0, -HAND.centre, 0])
  pos['toe.L'] = at('foot.L', [0, -BODY.ankle + 0.02, 0.09])
  pos['toe.R'] = at('foot.R', [0, -BODY.ankle + 0.02, 0.09])
  pos.crown = at('head', [0, BODY.headR * 2, 0])
  return pos as ReturnType<typeof solve>
}
/** Mitten size: the keeper's gloves are bigger. `centre` is the mitten's middle below the wrist. */
export const HAND = { centre: 0.055, keeper: 1.35 }
/** The drawn head: an egg around `centre` above the head joint, radii [x, y, z]. Bigger than headR, same joints. */
export const HEAD = { centre: 0.088, r: [0.096, 0.104, 0.1] as V3 }
