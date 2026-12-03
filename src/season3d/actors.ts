import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
// The figure is "Universal Animation Library" by Quaternius, CC0 (public domain), trimmed to the clips we use.
// It is bundled into the page as base64 and parsed from memory: no network request.
import figure from './figure.glb?inline'
import { blob, toon, type Kit } from './kit'

let gltf: GLTF | null = null
let pending: Promise<void> | null = null
export function loadFigure(): Promise<void> {
  if (gltf) return Promise.resolve()
  pending ??= new Promise<void>((res, rej) => {
    const bin = atob(figure.slice(figure.indexOf(',') + 1))
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    new GLTFLoader().parse(
      bytes.buffer,
      '',
      (g) => {
        gltf = g
        classify()
        res()
      },
      rej,
    )
  })
  return pending
}

// Which part of the body each vertex belongs to, from its height and distance from the centre line (bind pose).
const SKIN = 0, HAIR = 1, SHIRT = 2, SHORTS = 3, SOCKS = 4, BOOTS = 5
const classes = new Map<string, Uint8Array>()
let scale = 1
function classify() {
  const g = gltf!
  g.scene.updateMatrixWorld(true)
  const meshes: THREE.SkinnedMesh[] = []
  g.scene.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && meshes.push(o as THREE.SkinnedMesh))
  const v = new THREE.Vector3()
  const box = new THREE.Box3()
  const worlds = meshes.map((m) => {
    const p = m.geometry.attributes.position
    const out: THREE.Vector3[] = []
    for (let i = 0; i < p.count; i++) out.push(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).clone())
    out.forEach((q) => box.expandByPoint(q))
    return out
  })
  const H = box.max.y - box.min.y
  scale = 1 / H
  const cx = (box.min.x + box.max.x) / 2
  meshes.forEach((m, mi) => {
    const cls = new Uint8Array(worlds[mi].length)
    worlds[mi].forEach((q, i) => {
      const h = (q.y - box.min.y) / H
      const ax = Math.abs(q.x - cx) / H
      let c = SKIN
      if (h < 0.05) c = BOOTS
      else if (h < 0.3) c = SOCKS
      else if (h < 0.4) c = SKIN
      else if (h < 0.55 && ax < 0.13) c = SHORTS
      else if (h >= 0.55 && h < 0.84 && ax < 0.12) c = SHIRT
      else if (ax >= 0.12 && h > 0.45) c = Math.hypot(ax - 0.12, h - 0.8) < 0.2 ? SHIRT : SKIN
      else if (h >= 0.945) c = HAIR
      cls[i] = c
    })
    classes.set(m.name || String(mi), cls)
  })
}

const paintCache = new Map<string, THREE.BufferGeometry>()
function painted(m: THREE.SkinnedMesh, key: string, kit: Kit) {
  const id = key + '|' + (m.name || '')
  let g = paintCache.get(id)
  if (!g) {
    g = m.geometry.clone()
    const cls = classes.get(m.name || '') ?? new Uint8Array(g.attributes.position.count)
    const pal = [kit.skin ?? 0xf1c9a5, kit.hair ?? 0x2a1c14, kit.shirt, kit.shorts, kit.socks, kit.boots ?? 0x161922]
    const col = new Float32Array(cls.length * 3)
    const c = new THREE.Color()
    for (let i = 0; i < cls.length; i++) {
      c.setHex(pal[cls[i]])
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    paintCache.set(id, g)
  }
  return g
}

export type Actor = {
  root: THREE.Group
  /** Show clip `name` at `time` seconds (looped), exactly; the same time always gives the same pose. */
  at: (name: string, time: number, speed?: number) => void
  /** Blend two clips: weight 0 is `a`, 1 is `b`. */
  mix: (a: string, ta: number, b: string, tb: number, w: number) => void
  /** A bone by short name, e.g. 'head', 'thigh.R', 'upper_arm.L', for adjusting a pose on top of a clip. */
  bone: (name: string) => THREE.Bone
  /** Add `v` radians to a bone's rotation on top of the current clip pose. Undone automatically at the next at()/mix(), so it never accumulates. */
  overlay: (name: string, axis: 'x' | 'y' | 'z', v: number) => void
  duration: (name: string) => number
  dispose: () => void
}

/** A generic mannequin in the kit colours, about 1 unit tall, facing +z. */
export function actor(kit: Kit): Actor {
  const src = gltf
  if (!src) throw new Error('figure not loaded')
  const root = new THREE.Group()
  const model = clone(src.scene)
  model.scale.setScalar(scale)
  root.add(model)
  const key = [kit.shirt, kit.shorts, kit.socks, kit.skin, kit.hair, kit.boots].join('-')
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh
    if (!m.isSkinnedMesh) return
    m.geometry = painted(m, key, kit)
    m.material = toon(0xffffff, { vertexColors: true })
    m.frustumCulled = false
  })
  root.add(blob(0.6))
  const mixer = new THREE.AnimationMixer(model)
  const actions = new Map<string, THREE.AnimationAction>()
  for (const clip of src.animations) {
    const a = mixer.clipAction(clip)
    a.play()
    a.weight = 0
    actions.set(clip.name, a)
  }
  const set = (name: string, time: number, weight: number) => {
    const a = actions.get(name)
    if (!a) return
    const d = a.getClip().duration
    a.time = ((time % d) + d) % d
    a.weight = weight
  }
  const clear = () => actions.forEach((a) => (a.weight = 0))
  // The mixer only writes a bone when the clip value changed since the last frame, so a bone the clip holds still would keep last frame's
  // overlay and add the next one on top (the body folding up over time). Put the clip pose back before every evaluation.
  const overlaid = new Map<THREE.Bone, THREE.Quaternion>()
  const undo = () => {
    overlaid.forEach((q, b) => b.quaternion.copy(q))
    overlaid.clear()
  }
  const bones = new Map<string, THREE.Bone>()
  model.traverse((o) => (o as THREE.Bone).isBone && bones.set(o.name.replace(/^DEF-/, ''), o as THREE.Bone))
  return {
    root,
    at(name, time, speed = 1) {
      undo()
      clear()
      set(name, time * speed, 1)
      mixer.update(0)
    },
    mix(a, ta, b, tb, w) {
      undo()
      clear()
      set(a, ta, 1 - w)
      set(b, tb, w)
      mixer.update(0)
    },
    bone: (n) => bones.get(n.replace(/\./g, '')) as THREE.Bone,
    overlay(n, axis, v) {
      const b = bones.get(n.replace(/\./g, '')) as THREE.Bone
      if (!overlaid.has(b)) overlaid.set(b, b.quaternion.clone())
      b.rotation[axis] += v
    },
    duration: (n) => actions.get(n)?.getClip().duration ?? 1,
    dispose: () => mixer.stopAllAction(),
  }
}

/** Fix an object to a bone, sized in world units (the bone's own scale is divided out). */
export function attach(a: Actor, boneName: string, obj: THREE.Object3D) {
  a.root.updateMatrixWorld(true)
  const b = a.bone(boneName)
  const ws = new THREE.Vector3().setFromMatrixScale(b.matrixWorld).x / (new THREE.Vector3().setFromMatrixScale(a.root.matrixWorld).x || 1)
  obj.scale.multiplyScalar(1 / ws)
  b.add(obj)
  return { bone: b, unit: 1 / ws }
}
