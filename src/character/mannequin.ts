import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
// The body is the mannequin from "Universal Animation Library" by Quaternius, CC0 (public domain). It is bundled into the
// page as base64 and parsed from memory: no network request. Only its mesh and skeleton are used: our own pose clips
// (src/character/clips.ts) drive the bones, so every move, keeper saves included, works the same as on the low-poly rig.
import figure from '../season3d/figure.glb?inline'
import { JOINTS, PARENT, type Joint } from './rig'
import type { HandPose, Look } from './actor'

let gltf: GLTF | null = null
let pending: Promise<void> | null = null
export const mannequinReady = () => gltf !== null
export function loadMannequin(): Promise<void> {
  if (gltf) return Promise.resolve()
  pending ??= new Promise<void>((res, rej) => {
    const bin = atob(figure.slice(figure.indexOf(',') + 1))
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    new GLTFLoader().parse(bytes.buffer, '', (g) => { gltf = g; measure(); res() }, rej)
  })
  return pending
}

/** Our joint -> the mannequin bone it drives. Bones not listed (shoulders, the middle spine bone, toes) follow their parent. */
const BONE: Record<Joint, string> = {
  hips: 'hips', 'spine.002': 'spine001', 'spine.003': 'spine003', neck: 'neck', head: 'head',
  'upper_arm.L': 'upper_armL', 'forearm.L': 'forearmL', 'hand.L': 'handL',
  'upper_arm.R': 'upper_armR', 'forearm.R': 'forearmR', 'hand.R': 'handR',
  'thigh.L': 'thighL', 'shin.L': 'shinL', 'foot.L': 'footL', 'thigh.R': 'thighR', 'shin.R': 'shinR', 'foot.R': 'footR',
}
const FINGERS = ['f_index', 'f_middle', 'f_ring', 'f_pinky'] as const
/** Finger curl per hand pose (radians per joint around each finger bone's x axis, which closes toward the palm). */
const CURL: Record<HandPose, { curl: [number, number, number]; thumb: number }> = {
  relaxed: { curl: [0.3, 0.4, 0.3], thumb: 0.2 },
  fist: { curl: [1.05, 1.25, 0.85], thumb: 0.55 },
  cupped: { curl: [0.55, 0.5, 0.3], thumb: 0.35 },
  open: { curl: [0.08, 0.1, 0.05], thumb: 0 },
  grip: { curl: [0.85, 0.95, 0.6], thumb: 0.45 },
}

// ---------- the kit, painted per pixel from where each point sits on the standing body ----------
let H = 1 // figure height in file units
const name = (b: THREE.Object3D) => b.name.replace(/^DEF-/, '')
/** Store each vertex's standing place (height, distance from the centre line, depth; in figure heights) as `kitPos`. */
function measure() {
  const g = gltf!
  g.scene.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(g.scene)
  H = box.max.y - box.min.y
  const v = new THREE.Vector3()
  g.scene.traverse((o) => {
    const m = o as THREE.SkinnedMesh
    if (!m.isSkinnedMesh) return
    const p = m.geometry.attributes.position
    const kit = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      m.applyBoneTransform(i, v.fromBufferAttribute(p, i)).applyMatrix4(m.matrixWorld)
      kit.set([(v.y - box.min.y) / H, Math.abs(v.x) / H, v.z / H], i * 3)
    }
    m.geometry.setAttribute('kitPos', new THREE.BufferAttribute(kit, 3))
  })
}
/**
 * Which part of the kit a point is, from its place in the bind pose (a T-pose: arms straight out to the sides).
 * Measured bands (figure heights): boots below 0.062, socks to 0.245 with a trim band to 0.262, shorts from 0.405 to the
 * waist at 0.585, the arms beyond 0.1 from the centre line, the head above 0.84.
 */
const KIT_GLSL = /* glsl */ `
uniform vec3 kitCol[11];
varying vec3 vKit;
vec3 kitColor() {
  float h = vKit.x, ax = vKit.y, z = vKit.z;
  if (h > 0.84 && ax < 0.08) return (h > 0.95 || (h > 0.875 && z < -0.008)) ? kitCol[1] : kitCol[0];
  if (ax > 0.1 && h > 0.7) return ax < 0.172 ? kitCol[2] : ax < 0.183 ? kitCol[10] : ax < 0.375 ? kitCol[8] : ax < 0.405 ? kitCol[9] : kitCol[7];
  if (h > 0.585) return kitCol[2];
  if (h > 0.405) return kitCol[3];
  if (h > 0.262) return kitCol[0];
  if (h > 0.245) return kitCol[5];
  if (h > 0.062) return kitCol[4];
  return kitCol[6];
}`
const matCache = new Map<string, THREE.MeshLambertMaterial>()
function kitMaterial(l: Look) {
  const keeper = l.role === 'keeper'
  const key = `${keeper}|${l.shirt}|${l.shorts}|${l.socks}|${l.trim}|${l.skin}|${l.hair}|${l.boots}|${l.gloves}`
  let mat = matCache.get(key)
  if (mat) return mat
  const skin = l.skin ?? 0xf1c9a5, trim = l.trim ?? 0xffffff
  // skin, hair, shirt, shorts, socks, sock band, boots, hands, lower arms, wrist, sleeve hem
  const pal = [skin, l.hair ?? 0x2a1c14, l.shirt, l.shorts, l.socks, trim, l.boots ?? 0x161922,
    keeper ? (l.gloves ?? 0xf3f5f7) : skin, keeper ? l.shirt : skin, keeper ? trim : skin, keeper ? l.shirt : trim]
  const kitCol = { value: pal.map((c) => new THREE.Color(c)) }
  mat = new THREE.MeshLambertMaterial()
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.kitCol = kitCol
    sh.vertexShader = 'attribute vec3 kitPos;\nvarying vec3 vKit;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvKit = kitPos;')
    // a lamp up close never lifts a player past the scenes' glow threshold: lit colour capped near the kit colour
    sh.fragmentShader = KIT_GLSL + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb = kitColor();')
      .replace('#include <opaque_fragment>', 'outgoingLight = min(outgoingLight, min(diffuseColor.rgb * 1.35, vec3(0.82)));\n#include <opaque_fragment>')
  }
  mat.customProgramCacheKey = () => 'kit-mannequin' // one program for every kit; colours are uniforms
  matCache.set(key, mat)
  return mat
}

/**
 * A mannequin dressed in `l`, driven by the joint groups of a low-poly actor (the "driver"). Call sync() after the
 * driver's pose changes. The driver's frames are the body's (+y up, +z forward, +x left), the mannequin's bones keep
 * their own: each driven bone gets the driver joint's rotation, on top of its standing pose.
 */
export function mannequin(l: Look, groups: Map<Joint, THREE.Group>) {
  const model = clone(gltf!.scene)
  model.scale.setScalar(1 / H)
  const keeper = l.role === 'keeper'
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh
    if (!m.isSkinnedMesh) return
    m.material = kitMaterial(l)
    m.frustumCulled = false
    m.userData.body = true
  })
  const bones = new Map<string, THREE.Bone>()
  model.traverse((o) => (o as THREE.Bone).isBone && bones.set(name(o), o as THREE.Bone))
  // every node from the model down, parents first, with its bind (local) rotation and its rotation relative to the model
  const nodes: THREE.Object3D[] = []
  model.traverse((o) => o !== model && nodes.push(o))
  const bindLocal = new Map(nodes.map((n) => [n, n.quaternion.clone()]))
  const relOf = (n: THREE.Object3D, rel: Map<THREE.Object3D, THREE.Quaternion>) =>
    n.parent === model ? new THREE.Quaternion() : rel.get(n.parent!)!
  const bindRel = new Map<THREE.Object3D, THREE.Quaternion>()
  for (const n of nodes) bindRel.set(n, relOf(n, bindRel).clone().multiply(n.quaternion))
  // standing rotation for each driven bone: legs, spine and head stand as bound; arms are bound in a T-pose, so swing them down
  const down = { L: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2), R: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2) }
  const rest = new Map<THREE.Bone, THREE.Quaternion>()
  const driven = new Map<THREE.Bone, Joint>()
  for (const j of JOINTS) {
    const b = bones.get(BONE[j])!
    const q = bindRel.get(b)!.clone()
    if (/arm|hand/.test(j)) q.premultiply(down[j.endsWith('.L') ? 'L' : 'R'])
    rest.set(b, q)
    driven.set(b, j)
  }
  if (keeper) for (const s of ['L', 'R']) bones.get('hand' + s)!.scale.setScalar(1.18) // gloves are bigger than hands
  // the hips bone moves with the driver's pelvis: same offset from standing, in the hips' parent frame
  const hips = bones.get('hips')!
  const hipsBind = hips.position.clone()
  const parentRel = new THREE.Matrix4()
  for (let n: THREE.Object3D | null = hips.parent; n && n !== model; n = n.parent) parentRel.premultiply(new THREE.Matrix4().compose(n.position, bindLocal.get(n)!, n.scale))
  const parentRelInv = parentRel.clone().invert()
  const hip0 = groups.get('hips')!.position.clone()

  const dq = new Map<Joint, THREE.Quaternion>()
  const rel = new Map<THREE.Object3D, THREE.Quaternion>()
  const handPose: Record<'L' | 'R', HandPose> = { L: 'relaxed', R: 'relaxed' }
  const tmp = new THREE.Quaternion(), d = new THREE.Vector3()
  function sync() {
    for (const j of JOINTS) {
      const par = PARENT[j]
      dq.set(j, (par ? dq.get(par)!.clone() : new THREE.Quaternion()).multiply(groups.get(j)!.quaternion))
    }
    // fingers back to bind, then curled for the hand pose
    for (const n of nodes) if (!driven.has(n as THREE.Bone)) n.quaternion.copy(bindLocal.get(n)!)
    for (const side of ['L', 'R'] as const) {
      const h = CURL[handPose[side]]
      FINGERS.forEach((f, i) => {
        const k = 1 + i * 0.08
        h.curl.forEach((c, n) => bones.get(`${f}0${n + 1}${side}`)?.rotateX(c * k))
      })
      bones.get(`thumb02${side}`)?.rotateX(h.thumb)
      bones.get(`thumb03${side}`)?.rotateX(h.thumb * 0.7)
    }
    for (const n of nodes) {
      const j = driven.get(n as THREE.Bone)
      const pr = relOf(n, rel)
      if (j) {
        const target = dq.get(j)!.clone().multiply(rest.get(n as THREE.Bone)!)
        n.quaternion.copy(tmp.copy(pr).invert().multiply(target))
        rel.set(n, target)
      } else rel.set(n, pr.clone().multiply(n.quaternion))
    }
    d.copy(groups.get('hips')!.position).sub(hip0).multiplyScalar(H)
    d.applyMatrix4(new THREE.Matrix4().extractRotation(parentRelInv)).divideScalar(parentRel.getMaxScaleOnAxis() || 1)
    hips.position.copy(hipsBind).add(d)
  }
  return {
    object: model,
    sync,
    hands(side: 'L' | 'R', p: HandPose) { handPose[side] = p },
  }
}
