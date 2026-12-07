import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BODY, HAND, HEAD, JOINTS, ORDER, PARENT, jointName, jointRotation, restOffset, type Joint, type Pose, type V3 } from './rig'
import { CLIPS, sample } from './clips'
import { addPose, blend } from './rig'
import { mannequin, mannequinReady } from './mannequin'

/**
 * The low-poly player: one rigid, faceted piece per joint (no skinning, so nothing stretches or tears), mitten hands with
 * no fingers, boots that are part of the leg. Solid matte colours from the kit, with a slight per-face variation.
 * One shared material for every player: a figure is 17 small meshes and no textures.
 */
export type Role = 'keeper' | 'defender' | 'midfielder' | 'striker'
export type Look = {
  shirt: number; shorts: number; socks: number; trim?: number; skin?: number; hair?: number; boots?: number
  role?: Role; gloves?: number
}
/** Builds differ only in width, never in length, so every clip fits every role. */
export const BUILDS: Record<Role, { shoulders: number; girth: number; limbs: number }> = {
  keeper: { shoulders: 1.05, girth: 1.04, limbs: 1.05 },
  defender: { shoulders: 1.08, girth: 1.08, limbs: 1.08 },
  midfielder: { shoulders: 1, girth: 1, limbs: 1 },
  striker: { shoulders: 0.97, girth: 0.95, limbs: 0.95 },
}

export type HandPose = 'relaxed' | 'fist' | 'cupped' | 'open' | 'grip'
/** Mittens have no fingers: a hand pose is just the wrist angle and a squeeze. */
const HANDS: Record<HandPose, { wrist: number; squeeze: number }> = {
  relaxed: { wrist: 0.08, squeeze: 1 },
  fist: { wrist: 0.2, squeeze: 0.85 },
  cupped: { wrist: 0.45, squeeze: 0.95 },
  open: { wrist: -0.15, squeeze: 1.05 },
  grip: { wrist: 0.3, squeeze: 0.9 },
}

export type Actor = {
  root: THREE.Group
  /** Show clip `name` at `time` seconds, exactly: the same time always gives the same pose. */
  at: (name: string, time: number, speed?: number) => void
  /** Blend two clips: weight 0 is `a`, 1 is `b`. */
  mix: (a: string, ta: number, b: string, tb: number, w: number) => void
  /** A joint by name, e.g. 'head', 'thigh.R', 'upper_arm.L'. Its frame is the body's: +y up, +z forward, +x the figure's left. */
  bone: (name: string) => THREE.Object3D
  /** Add `v` radians on top of the current clip pose (conventions in src/character/rig.ts). Undone at the next at()/mix(). */
  overlay: (name: string, axis: 'x' | 'y' | 'z', v: number) => void
  /** Lay a whole pose on top of the current one (`k` 0..1). Undone at the next at()/mix(). */
  layer: (p: Pose, k?: number) => void
  duration: (name: string) => number
  hands: (pose: HandPose | 'auto', side?: 'L' | 'R') => void
  dispose: () => void
}

// ---------- geometry ----------
let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const shade = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex()
/**
 * Non-indexed and coloured. Kit parts are faceted (each face a touch lighter or darker than its neighbours, flat normals);
 * skin parts are smooth (rounded normals, almost no variation), so faces and hands read soft while the kit stays low-poly.
 */
function paint(g: THREE.BufferGeometry, color: number, vary = 0.03, smooth = false): THREE.BufferGeometry {
  if (smooth && !g.index) {
    // shared corners first, so the normals round over the edges
    g.deleteAttribute('uv'); g.deleteAttribute('normal')
    g = mergeVertices(g, 1e-5)
    g.computeVertexNormals()
  }
  const ng = g.index ? g.toNonIndexed() : g
  ng.deleteAttribute('uv')
  if (!smooth) { ng.deleteAttribute('normal'); ng.computeVertexNormals() } // non-indexed: one normal per face
  const n = ng.attributes.position.count
  const col = new Float32Array(n * 3)
  const c = new THREE.Color(color)
  for (let f = 0; f < n; f += 3) {
    const k = 1 + (rnd() - 0.5) * 2 * vary
    for (let v = 0; v < 3; v++) col.set([c.r * k, c.g * k, c.b * k], (f + v) * 3)
  }
  ng.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return ng
}
type Shape = { seg?: number; flatZ?: number; bulge?: number; capTop?: number; capBot?: number; smooth?: boolean; front?: number; back?: number }
/**
 * A rounded, tapered limb or body piece hanging from y0 down by len: a lathe profile with domed ends and a slight bulge
 * near the top (muscle), instead of a plain cylinder. `flatZ` flattens it front to back; `front`/`back` round the chest.
 */
function limb(rTop: number, rBot: number, len: number, y0: number, color: number, o: Shape = {}) {
  const { seg = 8, flatZ = 1, bulge = 0.08, capTop = 0.55, capBot = 0.55, smooth = false } = o
  const yt = y0, yb = y0 - len
  const pts: THREE.Vector2[] = []
  const ct = rTop * capTop, cb = rBot * capBot
  if (cb > 0) pts.push(new THREE.Vector2(0.0005, yb - cb), new THREE.Vector2(rBot * 0.72, yb - cb * 0.72))
  for (const t of [0, 0.55, 1]) {
    const r = rBot + (rTop - rBot) * t + Math.sin(t * Math.PI) * bulge * (rTop + rBot) * 0.5 * (t > 0.5 ? 1 : 0.6)
    pts.push(new THREE.Vector2(r, yb + len * t))
  }
  if (ct > 0) pts.push(new THREE.Vector2(rTop * 0.72, yt + ct * 0.72), new THREE.Vector2(0.0005, yt + ct))
  const g = new THREE.LatheGeometry(pts, seg)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i)
    pos.setZ(i, z * flatZ * (z > 0 ? (o.front ?? 1) : (o.back ?? 1)))
  }
  g.computeVertexNormals()
  return paint(g, color, smooth ? 0.01 : 0.03, smooth)
}
/**
 * A torso piece from a side profile [y, radius] (bottom to top): turned into an oval (`flatZ`, fuller at the front than the
 * back), widened by `S` at the top for broad shoulders, and with the outer top lowered by `slope` so the shoulders fall
 * naturally to the arms. Twelve sides and a curved profile: rounded, with only a gentle facet.
 */
function torso(profile: [number, number][], G: number, S: number, color: number, flatZ: number, slope = 0) {
  const y0 = profile[0][0], y1 = profile[profile.length - 1][0]
  const pts = [new THREE.Vector2(0.0005, y0 - 0.004), ...profile.map(([y, r]) => new THREE.Vector2(r * G, y)), new THREE.Vector2(0.0005, y1 + 0.004)]
  const g = new THREE.LatheGeometry(pts, 12)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const t = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)))
    const wx = x * (1 + (S - 1) * t)
    const r = Math.hypot(x, z) || 1
    const outer = Math.abs(x) / r // 1 at the sides, 0 front and back
    p.setXYZ(i, wx, y - slope * outer * outer * Math.max(0, t - 0.45) / 0.55, z * flatZ * (z > 0 ? 1.06 : 0.9))
  }
  return paint(g, color, 0.025)
}
/** A ring (sleeve hem, sock band, waistband): a short open tube. */
const ring = (r0: number, r1: number, h: number, y: number, color: number, seg = 8, flatZ = 1) => {
  const g = new THREE.CylinderGeometry(r0, r1, h, seg, 1, true)
  g.scale(1, 1, flatZ)
  g.translate(0, y, 0)
  return paint(g, color, 0.02)
}
const lump = (r: V3, at: V3, color: number, detail = 1, o: { rotX?: number; rotZ?: number; smooth?: boolean; vary?: number } = {}) => {
  const g = new THREE.IcosahedronGeometry(1, detail)
  g.scale(r[0], r[1], r[2])
  if (o.rotX) g.rotateX(o.rotX)
  if (o.rotZ) g.rotateZ(o.rotZ)
  g.translate(at[0], at[1], at[2])
  return paint(g, color, o.vary ?? (o.smooth ? 0.008 : 0.025), o.smooth)
}

/** The head: an egg, narrower at the jaw, a touch of chin, flatter at the back. Smooth-shaded. */
function headShape(skin: number) {
  const g = new THREE.IcosahedronGeometry(1, 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const low = Math.max(0, -y)
    x *= 1 - 0.2 * low ** 1.4 // jaw
    z *= z > 0 ? 1 + 0.06 * low * (y < -0.55 ? 1 : 0.3) : 0.9 - 0.08 * low // chin forward, back of the head flatter
    y *= y > 0 ? 1.02 : 1
    p.setXYZ(i, x * HEAD.r[0], HEAD.centre + y * HEAD.r[1], 0.004 + z * HEAD.r[2])
  }
  return paint(g, skin, 0.006, true)
}
/** A cap of hair over the crown and the back of the head, with a short fringe; the face stays clear. */
function hair(color: number) {
  const [rx, ry, rz] = HEAD.r
  const g = new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.56)
  g.rotateX(-0.6)
  g.scale(rx * 1.07, ry * 1.06, rz * 1.04)
  g.translate(0, HEAD.centre + 0.008, -0.004)
  const fringe = new THREE.IcosahedronGeometry(1, 0)
  fringe.scale(rx * 0.78, 0.022, 0.03)
  fringe.rotateX(0.35)
  fringe.translate(0, HEAD.centre + ry * 0.62, rz * 0.66)
  return [paint(g, color, 0.05), paint(fringe, color, 0.05)]
}
/** Eyes with a glint, short brows, a soft nose and a small mouth line: all on the head's front. */
function face(skin: number, hairCol: number) {
  const c = HEAD.centre, out: THREE.BufferGeometry[] = []
  const eye = 0x15171d
  for (const s of [-1, 1]) {
    out.push(lump([0.0115, 0.017, 0.006], [s * 0.035, c + 0.006, 0.091], eye, 0, { smooth: true }))
    out.push(lump([0.0038, 0.0045, 0.002], [s * 0.035 + 0.004, c + 0.013, 0.0965], 0xffffff, 0, { vary: 0 }))
    out.push(lump([0.016, 0.0045, 0.004], [s * 0.037, c + 0.034, 0.088], shade(hairCol, 0.9), 0, { rotZ: -s * 0.14, vary: 0 }))
    out.push(lump([0.013, 0.022, 0.014], [s * HEAD.r[0] * 0.97, c - 0.004, -0.006], skin, 0, { smooth: true })) // ears
  }
  out.push(lump([0.011, 0.013, 0.012], [0, c - 0.018, 0.1], shade(skin, 0.97), 0, { smooth: true })) // nose
  out.push(lump([0.015, 0.0035, 0.004], [0, c - 0.046, 0.094], shade(skin, 0.6), 0, { vary: 0 })) // mouth
  return out
}
/** A mitten. Keepers: a big rounded sports glove, cupped, padded palm, thumb, and a thick wrist strap. */
function mitten(side: number, keeper: boolean, glove: number, strap: number) {
  const k = keeper ? HAND.keeper : 1
  const out: THREE.BufferGeometry[] = []
  const g = keeper ? new THREE.SphereGeometry(1, 9, 7) : new THREE.IcosahedronGeometry(1, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    // cup: the front and back edges curl toward the palm (the inside, -side x); flatter at the wrist
    const cx = x - side * 0.35 * z * z * (keeper ? 1 : 0.5)
    const w = 1 - 0.18 * Math.max(0, y) // narrower toward the wrist
    p.setXYZ(i, cx * 0.031 * k, -HAND.centre * k + y * HAND.centre * 0.92 * k, 0.004 + z * 0.045 * k * w)
  }
  out.push(paint(g, glove, 0.008, true))
  const thumb = new THREE.IcosahedronGeometry(1, 0)
  thumb.scale(0.013 * k, 0.034 * k, 0.013 * k)
  thumb.rotateX(-0.3)
  thumb.rotateZ(side * 0.25)
  thumb.translate(-side * 0.012 * k, -0.052 * k, 0.037 * k)
  out.push(paint(thumb, glove, 0.008, true))
  if (keeper) {
    out.push(lump([0.006 * k, 0.04 * k, 0.034 * k], [-side * 0.024 * k, -HAND.centre * k - 0.004, 0.004], shade(glove, 0.86), 0, { smooth: true })) // palm pad
    out.push(limb(0.046, 0.049, 0.034, 0.006, strap, { capTop: 0.35, capBot: 0.35, bulge: 0, seg: 8, flatZ: 0.86 })) // wrist strap
  }
  return out
}

const geoCache = new Map<string, THREE.BufferGeometry>()
function partsFor(j: Joint, l: Look): THREE.BufferGeometry | null {
  const role = l.role ?? 'midfielder'
  const b = BUILDS[role]
  const skin = l.skin ?? 0xf1c9a5
  const trim = l.trim ?? 0xffffff
  const boots = l.boots ?? 0x161922
  const keeper = role === 'keeper'
  const sleeve = keeper ? l.shirt : skin // keepers wear long sleeves
  const glove = keeper ? (l.gloves ?? 0xf3f5f7) : skin
  const G = b.girth, T = b.limbs, S = b.shoulders
  const side = j.endsWith('.L') ? 1 : -1
  const parts: THREE.BufferGeometry[] = []
  const skinLimb = (r0: number, r1: number, len: number, y0: number, o: Shape = {}) => limb(r0, r1, len, y0, skin, { smooth: true, ...o })
  switch (j) {
    case 'hips':
      // shorts: a rounded seat, a little wider at the bottom
      parts.push(limb(0.104 * G, 0.124 * G, 0.11, 0.058, l.shorts, { seg: 12, flatZ: 0.78, capTop: 0, capBot: 0.3, bulge: 0.03 }))
      break
    case 'spine.002':
      // the belly: narrowest at the waist, widening into the chest; the hem hangs over the shorts waistband
      parts.push(torso([[-0.032, 0.1], [-0.018, 0.112], [0.03, 0.108], [0.085, 0.117], [0.13, 0.125], [0.17, 0.118], [0.19, 0.06]], G, 1, l.shirt, 0.7))
      break
    case 'spine.003': {
      // the chest: an oval barrel, widest across the upper chest, rounding over into sloped shoulders and the neck
      parts.push(torso([[-0.05, 0.09], [-0.03, 0.118], [0.0, 0.127], [0.045, 0.143], [0.078, 0.15], [0.098, 0.138], [0.116, 0.108], [0.131, 0.07], [0.145, 0.04]], G, S, l.shirt, 0.64, 0.022))
      parts.push(ring(0.044, 0.056, 0.024, 0.132, trim, 10, 0.85)) // collar
      break
    }
    case 'neck':
      parts.push(skinLimb(0.036, 0.042, 0.075, 0.065, { capTop: 0, capBot: 0, bulge: 0 }))
      break
    case 'head':
      parts.push(headShape(skin), ...hair(l.hair ?? 0x2a1c14), ...face(skin, l.hair ?? 0x2a1c14))
      break
    case 'upper_arm.L': case 'upper_arm.R':
      if (keeper) parts.push(limb(0.053 * T, 0.041 * T, BODY.upperArm - 0.022, -0.02, l.shirt, { bulge: 0.1, capBot: 0.6, capTop: 0.5, seg: 10 }))
      else {
        parts.push(limb(0.055 * T, 0.055 * T, 0.068, -0.02, l.shirt, { capBot: 0, capTop: 0.5, bulge: 0.04, seg: 10 })) // short sleeve, a little flared
        parts.push(ring(0.0575 * T, 0.058 * T, 0.011, -0.083, trim, 10))
        parts.push(skinLimb(0.046 * T, 0.039 * T, 0.1, -0.065, { capTop: 0, bulge: 0.12, capBot: 0.6 }))
      }
      break
    case 'forearm.L': case 'forearm.R':
      // drawn a touch short of the wrist, so the hand reads compact
      parts.push(limb(0.041 * T, 0.031 * T, BODY.forearm * 0.95, 0, sleeve, { smooth: !keeper, bulge: 0.14, capTop: 0.4, capBot: 0.5 }))
      break
    case 'hand.L': case 'hand.R':
      parts.push(...mitten(side, keeper, glove, trim))
      break
    case 'thigh.L': case 'thigh.R':
      // shorts leg, flared, with a hem stripe in the trim colour; then the thigh and a rounded knee
      parts.push(limb(0.064 * G, 0.072 * G, 0.1, 0.015, l.shorts, { capTop: 0.5, capBot: 0, bulge: 0.02 }))
      parts.push(ring(0.0735 * G, 0.0745 * G, 0.011, -0.08, trim))
      parts.push(skinLimb(0.058 * T, 0.045 * T, 0.13, -0.08, { capTop: 0, capBot: 0.75, bulge: 0.1 }))
      break
    case 'shin.L': case 'shin.R':
      // the sock: calf bulge, tapered to the ankle, a turned-over top with a trim stripe
      parts.push(limb(0.048 * T, 0.032 * T, BODY.shin - 0.01, -0.012, l.socks, { capTop: 0.3, capBot: 0, bulge: 0.16 }))
      parts.push(ring(0.055 * T, 0.054 * T, 0.03, -0.03, shade(l.socks, 0.92)))
      parts.push(ring(0.0555 * T, 0.0555 * T, 0.008, -0.04, trim))
      break
    case 'foot.L': case 'foot.R': {
      // the boot: upper with a toe cap, heel, a lighter sole and a side stripe; sole on the ground when standing
      const y0 = -BODY.ankle
      parts.push(lump([0.04 * T, 0.03, 0.074], [0, y0 + 0.032, 0.03], boots))
      parts.push(lump([0.036 * T, 0.03, 0.032], [0, y0 + 0.036, -0.026], boots, 0))
      parts.push(lump([0.043 * T, 0.0085, 0.086], [0, y0 + 0.009, 0.026], shade(boots, 2.4) || 0x5a5f6b, 0))
      parts.push(lump([0.0425 * T, 0.0055, 0.042], [0, y0 + 0.03, 0.026], trim, 0))
      break
    }
  }
  return parts.length ? mergeGeometries(parts) : null
}
function geometry(j: Joint, l: Look) {
  const key = `${j}|${l.role}|${l.shirt}|${l.shorts}|${l.socks}|${l.trim}|${l.skin}|${l.hair}|${l.boots}|${l.gloves}`
  let g = geoCache.get(key)
  if (g === undefined) {
    seed = 7 + JOINTS.indexOf(j) * 101 // the same faces get the same shade on every player
    g = partsFor(j, l) ?? new THREE.BufferGeometry()
    geoCache.set(key, g)
  }
  return g
}
let material: THREE.MeshLambertMaterial | null = null
/**
 * Matte and coloured per vertex: the whole squad shares this one material. Faceting comes from the geometry's normals
 * (flat on the kit, smooth on skin). Lambert (diffuse only) keeps it matte and cheap, and ignores a scene's reflection
 * map, so bright rooms never make the players glow.
 */
export const bodyMaterial = () => (material ??= new THREE.MeshLambertMaterial({ vertexColors: true }))

const blobTex = () => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(0,0,0,.45)')
  r.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}
let blobMat: THREE.MeshBasicMaterial | null = null
const blobGeo = new THREE.PlaneGeometry(0.55, 0.55).rotateX(-Math.PI / 2)

// ---------- the actor ----------
export function makeActor(l: Look): Actor {
  const b = BUILDS[l.role ?? 'midfielder']
  const root = new THREE.Group()
  const groups = new Map<Joint, THREE.Group>()
  const mat = bodyMaterial()
  for (const j of JOINTS) {
    const g = new THREE.Group()
    g.name = j
    g.rotation.order = ORDER[j]
    g.position.fromArray(restOffset(j, b.shoulders))
    const par = PARENT[j]
    ;(par ? groups.get(par)! : root).add(g)
    groups.set(j, g)
  }
  // a marker at the top of the head (for hats): head length = its first child
  const tip = new THREE.Object3D()
  tip.position.set(0, 0.125, 0)
  groups.get('head')!.add(tip)
  // the mannequin body when it is loaded (the game waits for it); the low-poly pieces otherwise (tests, labs)
  const body = mannequinReady() ? mannequin(l, groups) : null
  if (body) root.add(body.object)
  for (const j of JOINTS) {
    if (body) break
    const geo = geometry(j, l)
    if (!geo.attributes.position) continue
    const m = new THREE.Mesh(geo, mat)
    m.userData.body = true
    groups.get(j)!.add(m)
  }
  const blob = new THREE.Mesh(blobGeo, (blobMat ??= new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false })))
  blob.position.y = 0.012
  blob.renderOrder = 1
  root.add(blob)

  const hip0 = restOffset('hips')
  let pose: Pose = {}
  const handPose: Record<'L' | 'R', HandPose | 'auto'> = { L: 'auto', R: 'auto' }
  let clipName = 'Idle_Loop'
  const applyJoint = (j: Joint) => {
    const g = groups.get(j)!
    let v = pose[j] ?? [0, 0, 0]
    if (j === 'hand.L' || j === 'hand.R') {
      const hp = handPose[j === 'hand.L' ? 'L' : 'R']
      const h = HANDS[hp === 'auto' ? (/Jog|Sprint|Run/.test(clipName) ? 'fist' : 'relaxed') : hp]
      v = [v[0] + h.wrist, v[1], v[2]]
      g.scale.setScalar(h.squeeze)
      body?.hands(j === 'hand.L' ? 'L' : 'R', hp === 'auto' ? (/Jog|Sprint|Run/.test(clipName) ? 'fist' : 'relaxed') : hp)
    }
    const r = jointRotation(j, v)
    g.rotation.set(r[0], r[1], r[2])
    if (j === 'hips') {
      const lf = pose.lift ?? [0, 0, 0]
      g.position.set(hip0[0] + lf[0], hip0[1] + lf[1], hip0[2] + lf[2])
    }
  }
  const apply = () => { JOINTS.forEach(applyJoint); body?.sync() }
  const clip = (n: string) => CLIPS[n] ?? CLIPS.Idle_Loop
  apply()
  return {
    root,
    at(name, time, speed = 1) {
      clipName = name
      pose = sample(clip(name), time * speed)
      apply()
    },
    mix(a, ta, bn, tb, w) {
      clipName = w < 0.5 ? a : bn
      pose = blend(sample(clip(a), ta), sample(clip(bn), tb), w)
      apply()
    },
    bone(n) {
      const j = jointName(n)
      return (j ? groups.get(j) : groups.get('hips'))!
    },
    overlay(n, axis, v) {
      const j = jointName(n)
      if (!j || !v) return
      const cur = [...(pose[j] ?? [0, 0, 0])] as V3
      cur['xyz'.indexOf(axis)] += v
      pose = { ...pose, [j]: cur }
      applyJoint(j)
      body?.sync()
    },
    layer(p, k = 1) {
      pose = addPose(pose, k === 1 ? p : blend({}, p, k))
      apply()
    },
    duration: (n) => clip(n).dur,
    hands(p, side) {
      if (side !== 'R') handPose.L = p
      if (side !== 'L') handPose.R = p
      applyJoint('hand.L')
      applyJoint('hand.R')
      body?.sync()
    },
    dispose: () => {},
  }
}
