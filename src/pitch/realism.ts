import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Actor } from '../season3d/actors'
import { facetedBall } from '../season3d/kit'

/**
 * The look of the playable pitch: physically based materials, real shadows from the floodlights, grass with mowing
 * stripes and blade noise in a shader, and a panelled ball. All drawn in code.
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
 * Grass: breaks up the flat stripes with broad soft patches (and only a hint of blades, to match the low-poly players). Works on any lit material that has a map. `scroll` moves the noise with a scrolling pitch.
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
diffuseColor.rgb *= 0.9 + patches * 0.14 + (blades - 0.5) * 0.04; // broad soft patches, only a hint of blades: the stylised look
float dist = length(cameraPosition - vWorldP);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 1.04, 0.95), smoothstep(6.0, 20.0, dist));`,
      )
  }
  mat.needsUpdate = true
}

/** The match ball: the same faceted low-poly ball as the season scenes, with a little gloss, casting a shadow. */
export function realBall(r = 0.1) {
  const m = new THREE.Mesh(facetedBall(), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45, metalness: 0 }))
  m.scale.setScalar(r)
  m.castShadow = true
  return m
}

/**
 * Turns on real shadows for a figure and hides its round blob shadow. The low-poly character already carries its face
 * (eyes, nose) and its matte faceted material, so nothing else is added here.
 */
export function dressUp(a: Actor) {
  a.root.traverse((o) => {
    if (!o.userData.body) return
    o.castShadow = true
    o.receiveShadow = true
  })
  a.root.children.filter((c) => (c as THREE.Mesh).geometry instanceof THREE.PlaneGeometry).forEach((c) => (c.visible = false))
}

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
