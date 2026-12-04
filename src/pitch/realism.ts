import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Actor } from '../season3d/actors'

/**
 * The look of the playable pitch: physically based materials, real shadows from the floodlights, grass with mowing
 * stripes and blade noise in a shader, a panelled ball, and simple faces on the players. All drawn in code.
 */

/** Soft reflections for the standard materials, from three's built-in room environment (no download). */
export function environment(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const pm = new THREE.PMREMGenerator(renderer)
  const env = new RoomEnvironment()
  scene.environment = pm.fromScene(env, 0.04).texture
  scene.environmentIntensity = 0.25
  pm.dispose()
  env.dispose()
}

/** A floodlight that casts real shadows over the area where the play happens. */
export function shadowLight(scene: THREE.Scene, center: THREE.Vector3, span = 7) {
  const sun = new THREE.DirectionalLight(0xfff1dc, 0.9)
  sun.position.set(center.x + 4, 9, center.z + 5)
  sun.target.position.copy(center)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.02
  sun.shadow.radius = 3
  const c = sun.shadow.camera
  c.left = c.bottom = -span
  c.right = c.top = span
  c.near = 1
  c.far = 30
  scene.add(sun, sun.target)
  return sun
}

/**
 * Grass: breaks up the flat texture with two scales of noise (patches and blades) and a soft sheen at grazing angles,
 * so the pitch reads as turf from close up. Works on any lit material that has a map. `scroll` moves the noise with a scrolling pitch.
 */
export function grass(mat: THREE.Material, scroll?: { value: number }) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uScroll = scroll ?? { value: 0 }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWorldP;
uniform float uScroll;
float gh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(gh(i), gh(i + vec2(1, 0)), u.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), u.x), u.y);
}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
vec2 gp = vWorldP.xz - vec2(0.0, uScroll);
float patches = gn(gp * 0.9) * 0.6 + gn(gp * 2.7) * 0.4;
float blades = gn(gp * vec2(60.0, 18.0)) * 0.5 + gn(gp * vec2(23.0, 70.0)) * 0.5;
diffuseColor.rgb *= 0.86 + patches * 0.2 + (blades - 0.5) * 0.16;
float dist = length(cameraPosition - vWorldP);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 1.04, 0.95), smoothstep(6.0, 20.0, dist));`,
      )
  }
  mat.needsUpdate = true
}

/** A match ball: smooth, with the twelve black pentagons of the classic 32-panel ball, and a slight gloss. */
export function realBall(r = 0.1) {
  const g = new THREE.IcosahedronGeometry(1, 4)
  const ico = new THREE.IcosahedronGeometry(1, 0)
  const centres: THREE.Vector3[] = []
  const pos = ico.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i).normalize()
    if (!centres.some((c) => c.distanceTo(v) < 0.01)) centres.push(v)
  }
  ico.dispose()
  const p = g.attributes.position
  const col = new Float32Array(p.count * 3)
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize()
    const near = Math.max(...centres.map((c) => c.dot(v)))
    // a pentagon around each of the 12 vertices, with a thin seam ring between panels
    const k = near > 0.935 ? 0.08 : near > 0.925 ? 0.55 : Math.abs(near - 0.8) < 0.006 ? 0.75 : 0.97
    col.set([k, k, k], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0 }))
  m.scale.setScalar(r)
  m.castShadow = true
  return m
}

const faceMats = new Map<string, THREE.Material>()
const mat = (c: number, rough = 0.6) => {
  const k = `${c}-${rough}`
  let m = faceMats.get(k)
  if (!m) faceMats.set(k, (m = new THREE.MeshStandardMaterial({ color: c, roughness: rough })))
  return m
}
/** Skin a little darker, for the nose, ears and lips. */
const shade = (c: number, f: number) => {
  const col = new THREE.Color(c)
  col.multiplyScalar(f)
  return col.getHex()
}

/**
 * Swaps the cartoon shading of a season figure for standard materials, turns on its shadows, and gives it a face:
 * eyes with irises and a catch light, eyebrows, a nose, ears and lips. The face is fixed to the head bone so it moves
 * with every animation.
 */
export function dressUp(a: Actor, skin: number, hair: number) {
  a.root.traverse((o) => {
    const m = o as THREE.SkinnedMesh
    if (!m.isSkinnedMesh) return
    m.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 })
    m.castShadow = true
    m.receiveShadow = true
  })
  // the round blob shadow under the figure is replaced by the real one
  a.root.children.filter((c) => (c as THREE.Mesh).geometry instanceof THREE.PlaneGeometry).forEach((c) => (c.visible = false))
  const f = new THREE.Group()
  const S = FACE.size
  const white = mat(0xf4f1ea, 0.3)
  const iris = mat(0x3a2616, 0.2)
  const eyeG = new THREE.SphereGeometry(0.095 * S, 12, 10)
  const irisG = new THREE.SphereGeometry(0.062 * S, 10, 8)
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(eyeG, white)
    eye.position.set(s * 0.21 * S, 0.06 * S, 0)
    eye.scale.set(1, 0.7, 0.55)
    f.add(eye)
    const ir = new THREE.Mesh(irisG, iris)
    ir.position.set(s * 0.21 * S, 0.055 * S, 0.055 * S)
    ir.scale.set(1, 1, 0.5)
    f.add(ir)
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.26 * S, 0.05 * S, 0.05 * S), mat(hair, 0.9))
    brow.position.set(s * 0.22 * S, 0.2 * S, 0.02 * S)
    brow.rotation.z = -s * 0.12
    f.add(brow)
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.1 * S, 8, 6), mat(shade(skin, 0.92), 0.7))
    ear.position.set(s * 0.56 * S, 0.02 * S, -0.4 * S)
    ear.scale.set(0.45, 1, 0.7)
    f.add(ear)
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.075 * S, 0.24 * S, 8), mat(shade(skin, 0.95), 0.6))
  nose.position.set(0, -0.09 * S, 0.05 * S)
  nose.rotation.x = Math.PI / 2 + 0.35
  f.add(nose)
  const lips = new THREE.Mesh(new THREE.CapsuleGeometry(0.035 * S, 0.17 * S, 3, 8), mat(shade(skin, 0.72), 0.5))
  lips.rotation.z = Math.PI / 2
  lips.position.set(0, -0.3 * S, -0.01 * S)
  f.add(lips)
  // Place the face in world terms (the figure stands facing +z), then hand it to the head bone so it follows every animation.
  a.root.updateMatrixWorld(true)
  const head = a.bone('head')
  const top = head.children[0] ? head.children[0].getWorldPosition(new THREE.Vector3()) : null
  const base = head.getWorldPosition(new THREE.Vector3())
  const scale = a.root.getWorldScale(new THREE.Vector3()).y || 1
  const at = (top ? base.clone().lerp(top, FACE.up) : base.clone().setY(base.y + FACE.up * 0.1 * scale)).add(new THREE.Vector3(0, 0, FACE.forward * scale))
  head.add(f)
  head.updateMatrixWorld(true)
  f.position.copy(head.worldToLocal(at))
  const hq = head.getWorldQuaternion(new THREE.Quaternion())
  f.quaternion.copy(hq.invert().multiply(a.root.getWorldQuaternion(new THREE.Quaternion())))
  const hs = head.getWorldScale(new THREE.Vector3()).x
  f.scale.setScalar(scale / hs)
  return f
}
/** Where the face sits: `up` along the head bone (0 neck, 1 crown), `forward` and `size` in world units for a figure 1 tall. */
export const FACE = { up: 0.45, forward: 0.058, size: 0.075 }

/** Floodlight glow: bloom on the bright parts only, dropped on its own if the device is slow. */
export async function bloom(renderer: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera) {
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
    import('three/examples/jsm/postprocessing/EffectComposer.js'),
    import('three/examples/jsm/postprocessing/RenderPass.js'),
    import('three/examples/jsm/postprocessing/UnrealBloomPass.js'),
    import('three/examples/jsm/postprocessing/OutputPass.js'),
  ])
  const composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene, cam))
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.45, 0.97))
  composer.addPass(new OutputPass())
  return composer
}
