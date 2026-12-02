import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/**
 * Short animated 3D scenes for the season story, drawn in code (no downloaded models, so no licences).
 * Each builder fills a THREE.Scene and returns `update(seconds)`, called every frame.
 */
type Built = { update: (t: number) => void }
type Builder = (scene: THREE.Scene, camera: THREE.PerspectiveCamera) => Built

const mat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.7, ...extra })
const glow = (color: number) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2, flatShading: true })

function add<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x = 0, y = 0, z = 0): T {
  o.position.set(x, y, z)
  parent.add(o)
  return o
}
const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
const ball = (r = 0.18) => new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(0xffffff))

/** A simple low-poly person: legs, body, head. */
function person(shirt: number, skin = 0xf0c8a0) {
  const g = new THREE.Group()
  add(g, box(0.14, 0.5, 0.14, mat(0x1b2250)), -0.09, 0.25)
  add(g, box(0.14, 0.5, 0.14, mat(0x1b2250)), 0.09, 0.25)
  add(g, box(0.4, 0.5, 0.22, mat(shirt)), 0, 0.75)
  add(g, new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), mat(skin)), 0, 1.15)
  return g
}

function stage(scene: THREE.Scene, hue: number) {
  scene.background = new THREE.Color().setHSL(hue / 360, 0.5, 0.07)
  scene.fog = new THREE.Fog(scene.background, 6, 16)
  scene.add(new THREE.HemisphereLight(0xbcd0ff, 0x101828, 1.1))
  const sun = new THREE.DirectionalLight(0xffffff, 2.2)
  sun.position.set(3, 6, 4)
  scene.add(sun)
}
function pitch(scene: THREE.Scene) {
  add(scene, box(14, 0.1, 10, mat(0x1f7a3a)), 0, -0.05, 0)
  for (let i = -3; i <= 3; i++) add(scene, box(1, 0.101, 10, mat(i % 2 ? 0x1f7a3a : 0x25873f)), i * 2, -0.049, 0)
}
function goal(scene: THREE.Scene, x: number, z: number, rot = 0) {
  const g = new THREE.Group()
  const w = mat(0xffffff)
  add(g, box(0.08, 1.1, 0.08, w), -1.2, 0.55)
  add(g, box(0.08, 1.1, 0.08, w), 1.2, 0.55)
  add(g, box(2.48, 0.08, 0.08, w), 0, 1.1)
  add(g, box(2.4, 1.1, 0.02, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.12 })), 0, 0.55, -0.5)
  g.position.set(x, 0, z)
  g.rotation.y = rot
  scene.add(g)
  return g
}
function spot(scene: THREE.Scene, color: number, x: number, z: number) {
  const l = new THREE.SpotLight(color, 60, 12, 0.5, 0.5)
  l.position.set(x, 5, z)
  scene.add(l)
  return l
}
const ease = (t: number) => t * t * (3 - 2 * t)

const SCENES: Record<string, Builder> = {
  // August: sitting on the bench while the pitch lives on without you
  preseason(scene, cam) {
    stage(scene, 215); pitch(scene)
    add(scene, box(2.2, 0.12, 0.5, mat(0x6b4a2b)), -1.4, 0.45, 1.2)
    add(scene, box(2.2, 0.5, 0.1, mat(0x6b4a2b)), -1.4, 0.75, 1.0)
    const me = add(scene, person(0xdb5049), -1.4, 0.15, 1.2)
    const mate = add(scene, person(0x2f6df0), 1.5, 0, -0.5)
    const b = add(scene, ball(), 2.2, 0.18, -0.2)
    cam.position.set(0, 2.2, 5.5); cam.lookAt(0, 0.8, 0)
    return { update: (t) => { me.rotation.z = Math.sin(t * 1.4) * 0.03; me.position.y = 0.15 + Math.abs(Math.sin(t * 2)) * 0.02; mate.position.x = 1.5 + Math.sin(t) * 0.6; b.position.x = mate.position.x + 0.7; b.position.y = 0.18 + Math.abs(Math.sin(t * 5)) * 0.15; b.rotation.z = t * 4; cam.position.x = Math.sin(t * 0.3) * 1.2; cam.lookAt(0, 0.8, 0) } }
  },
  // September: the foul inside the area
  penalty(scene, cam) {
    stage(scene, 140); pitch(scene); goal(scene, 0, -3.2)
    const line = new THREE.Mesh(new THREE.BoxGeometry(6, 0.02, 0.06), glow(0xffffff)); add(scene, line, 0, 0.02, -1.2)
    const me = add(scene, person(0xdb5049), 0, 0, -0.4)
    const def = add(scene, person(0x2f6df0), 0.3, 0, -0.1)
    const b = add(scene, ball(), -0.5, 0.18, -0.6)
    cam.position.set(2.6, 1.8, 3.2); cam.lookAt(0, 0.6, -1)
    return { update: (t) => { const k = (t % 4) / 4; const fall = ease(Math.min(1, Math.max(0, (k - 0.35) / 0.2))); me.rotation.z = fall * 1.3; me.position.y = fall * 0.25; me.position.x = fall * -0.4; def.position.z = -0.1 - Math.min(k, 0.4) * 0.5; b.position.z = -0.6 - k * 1.8; b.rotation.x = t * 6; if (k > 0.9) { me.rotation.z = 0; me.position.set(0, 0, -0.4) } } }
  },
  // October: the microphones
  defeat(scene, cam) {
    stage(scene, 350)
    const mics: THREE.Group[] = []
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group()
      add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.0, 8), mat(0x222a44)), 0, 0.5)
      add(g, new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), mat(0x9aa4c8)), 0, 1.1)
      g.position.set(-1.6 + i * 0.8, 0, Math.abs(i - 2) * 0.35 - 0.5); g.rotation.z = (i - 2) * -0.06; scene.add(g); mics.push(g)
    }
    const led = add(scene, new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), glow(0xff3030)), 2.6, 1.9, -1)
    const flash = new THREE.PointLight(0xffffff, 0, 10); flash.position.set(0, 2.5, 2); scene.add(flash)
    add(scene, new THREE.Mesh(new THREE.PlaneGeometry(14, 8), mat(0x101428)), 0, 2, -3)
    cam.position.set(0, 1.4, 4.2); cam.lookAt(0, 0.9, 0)
    return { update: (t) => { led.visible = Math.sin(t * 5) > 0; flash.intensity = Math.max(0, Math.sin(t * 3.1)) ** 12 * 80; mics.forEach((m, i) => (m.rotation.x = Math.sin(t * 1.6 + i) * 0.05)); cam.position.x = Math.sin(t * 0.4) * 0.8; cam.lookAt(0, 0.9, 0) } }
  },
  // November: the offside flag
  offside(scene, cam) {
    stage(scene, 330); pitch(scene)
    add(scene, box(0.03, 0.02, 8, glow(0xffe066)), 0.2, 0.03, 0)
    const att = add(scene, person(0xdb5049), 0.2, 0, 1.0)
    const dfd = add(scene, person(0x2f6df0), 0.2, 0, -0.6)
    const dfd2 = add(scene, person(0x2f6df0), -1.4, 0, -1.8)
    add(scene, new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), mat(0xdddddd)), 2.6, 0.8, 0.4)
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6, 12, 1), new THREE.MeshStandardMaterial({ color: 0xff2e63, side: THREE.DoubleSide, flatShading: true }))
    add(scene, flag, 3.05, 1.35, 0.4)
    const base = (flag.geometry.attributes.position as THREE.BufferAttribute).array.slice()
    cam.position.set(-1, 2.2, 4.6); cam.lookAt(1, 0.7, 0)
    return { update: (t) => { const p = flag.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(t * 6 + base[i * 3] * 4) * 0.12 * (base[i * 3] + 0.45)); p.needsUpdate = true; flag.position.y = 1.35 + Math.sin(t * 2) * 0.04; att.position.z = 1.0 - Math.min(t % 4, 1) * 0.0; dfd2.position.x = -1.4 + Math.sin(t) * 0.2; dfd.rotation.y = Math.sin(t * 0.8) * 0.3; cam.lookAt(1, 0.7, 0) } }
  },
  // December: the offer
  offer(scene, cam) {
    stage(scene, 45)
    const table = add(scene, box(5, 0.2, 2.6, mat(0x3a2b1a)), 0, 0.5, 0)
    const lid = new THREE.Group(); add(lid, box(1.6, 0.08, 1.0, mat(0x2a2f55)), 0, 0, 0.5); add(scene, lid, 0, 1.0, -0.5)
    add(scene, box(1.6, 0.4, 1.0, mat(0x353c70)), 0, 0.85, 0)
    const paper = add(scene, box(1.1, 0.02, 0.8, glow(0xfff2b0)), 0, 1.06, 0)
    const coins: THREE.Mesh[] = []
    for (let i = 0; i < 7; i++) coins.push(add(scene, new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16), glow(0xfbbf24)), -1.5 + i * 0.5, 1.4, 0.6))
    spot(scene, 0xffe6a0, 0, 2)
    cam.position.set(0, 2.6, 4.2); cam.lookAt(0, 1, 0)
    return { update: (t) => { const open = ease((Math.sin(t * 0.9) + 1) / 2); lid.rotation.x = -open * 1.6; paper.position.y = 1.06 + open * 0.5; paper.rotation.y = t; coins.forEach((c, i) => { c.position.y = 1.4 + Math.sin(t * 2 + i) * 0.2; c.rotation.x = t * 3 + i }); void table; cam.position.x = Math.sin(t * 0.3) * 1.2; cam.lookAt(0, 1, 0) } }
  },
  // January: the medical cross
  ankle(scene, cam) {
    stage(scene, 170)
    const cross = new THREE.Group(); add(cross, box(0.5, 1.6, 0.3, glow(0xff3a3a))); add(cross, box(1.6, 0.5, 0.3, glow(0xff3a3a))); scene.add(cross); cross.position.y = 1.2
    const ring = add(scene, new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.04, 8, 48), glow(0xffffff)), 0, 1.2, 0)
    const boot = new THREE.Group(); add(boot, box(0.5, 0.25, 1.0, mat(0xf0f0f0)), 0, 0, 0); add(boot, box(0.4, 0.6, 0.4, mat(0xf0c8a0)), 0, 0.4, -0.25); scene.add(boot); boot.position.set(-2.2, 0.3, 0)
    cam.position.set(0, 1.4, 5); cam.lookAt(0, 1.1, 0)
    return { update: (t) => { cross.rotation.y = t * 0.8; const s = 1 + Math.sin(t * 3) * 0.06; cross.scale.set(s, s, s); ring.scale.setScalar(1 + (t % 2) * 0.25); ring.rotation.x = Math.PI / 2 + Math.sin(t) * 0.1; boot.rotation.z = Math.sin(t * 2) * 0.15; cam.lookAt(0, 1.1, 0) } }
  },
  // February: the derby penalty
  derby(scene, cam) {
    stage(scene, 15); pitch(scene); goal(scene, 0, -3)
    const keeper = add(scene, person(0xfbbf24), 0, 0, -2.8)
    const taker = add(scene, person(0xdb5049), -0.6, 0, 0.9)
    const b = add(scene, ball(), 0, 0.18, -0.4)
    const crowd = new THREE.Group(); for (let i = 0; i < 24; i++) add(crowd, new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), mat(i % 2 ? 0xdb5049 : 0x2f6df0)), -5 + i * 0.42, 0.6, -4.2); scene.add(crowd)
    spot(scene, 0xffffff, 0, -1)
    cam.position.set(0, 1.4, 3.4); cam.lookAt(0, 0.7, -2)
    return { update: (t) => { const k = (t % 3.4) / 3.4; const shot = ease(Math.min(1, Math.max(0, (k - 0.3) / 0.25))); b.position.set(shot * 0.9, 0.18 + Math.sin(shot * Math.PI) * 0.4, -0.4 - shot * 2.3); b.rotation.x = t * 10; keeper.position.x = shot * -0.9; keeper.rotation.z = shot * 0.5; taker.position.z = 0.9 - Math.min(k * 3, 0.9) * 0.6; crowd.children.forEach((c, i) => (c.position.y = 0.6 + Math.abs(Math.sin(t * 3 + i)) * 0.25 * (shot > 0.9 ? 1 : 0.3))); cam.lookAt(0, 0.7, -2) } }
  },
  // March: the late-night phone
  post(scene, cam) {
    stage(scene, 265)
    const phone = new THREE.Group(); add(phone, box(1.1, 2.1, 0.12, mat(0x10131f))); add(phone, box(0.95, 1.9, 0.02, glow(0x3b6cff)), 0, 0, 0.07); scene.add(phone); phone.position.y = 1.2
    const bubbles: THREE.Mesh[] = []
    for (let i = 0; i < 12; i++) bubbles.push(add(scene, new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), glow(i % 3 ? 0xff5470 : 0x5be39a)), (i % 6) * 0.5 - 1.2, 0, 0.6))
    cam.position.set(0, 1.5, 4); cam.lookAt(0, 1.2, 0)
    return { update: (t) => { phone.rotation.y = Math.sin(t * 0.7) * 0.5; phone.rotation.x = Math.sin(t * 0.5) * 0.1; bubbles.forEach((b, i) => { const k = ((t * 0.5 + i * 0.37) % 2) / 2; b.position.y = 0.2 + k * 2.6; b.position.x = (i % 6) * 0.5 - 1.2 + Math.sin(t + i) * 0.2; b.scale.setScalar(1 - k * 0.6) }); cam.lookAt(0, 1.2, 0) } }
  },
  // April: the captain's armband
  armband(scene, cam) {
    stage(scene, 205)
    const cap = add(scene, person(0xdb5049), 0, 0, 0); cap.scale.setScalar(1.6)
    const band = add(scene, new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 24), glow(0xfbbf24)), 0.35, 1.9, 0); band.rotation.y = Math.PI / 2
    const ring = add(scene, new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.03, 8, 64), glow(0xffffff)), 0, 0.02, 0); ring.rotation.x = Math.PI / 2
    spot(scene, 0xfbbf24, 0, 1)
    cam.position.set(0, 1.8, 5.2); cam.lookAt(0, 1.5, 0)
    return { update: (t) => { cap.rotation.y = t * 0.6; band.scale.setScalar(1 + Math.sin(t * 4) * 0.12); ring.scale.setScalar(1 + (t % 2) * 0.2); ring.rotation.z = t; cam.lookAt(0, 1.5, 0) } }
  },
  // May: the trophy
  final(scene, cam) {
    stage(scene, 48)
    const tr = new THREE.Group(); const gold = mat(0xfbbf24, { metalness: 0.7, roughness: 0.3 })
    add(tr, new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.3, 12), mat(0x2a2f55)), 0, 0.15)
    add(tr, new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.9, 12), gold), 0, 0.75)
    add(tr, new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.22, 0.9, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide, flatShading: true })), 0, 1.65)
    scene.add(tr)
    const n = 160; const pos = new Float32Array(n * 3); const vel: number[] = []
    for (let i = 0; i < n; i++) { pos.set([Math.random() * 6 - 3, Math.random() * 5, Math.random() * 4 - 2], i * 3); vel.push(0.4 + Math.random() * 0.8) }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const conf = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffd36b, size: 0.09 })); scene.add(conf)
    spot(scene, 0xffffff, 0, 1); spot(scene, 0xffd36b, -2, 2)
    cam.position.set(0, 1.8, 5); cam.lookAt(0, 1.2, 0)
    return { update: (t) => { tr.rotation.y = t * 0.9; const p = geo.attributes.position as THREE.BufferAttribute; for (let i = 0; i < n; i++) { let y = p.getY(i) - 0.012 * vel[i] * 3; if (y < 0) y = 5; p.setY(i, y) } p.needsUpdate = true; cam.lookAt(0, 1.2, 0) } }
  },
}

export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}

export default function Scene3D({ id }: { id: string }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = host.current
    const build = SCENES[id]
    if (!el || !build) return
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    el.appendChild(renderer.domElement)
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block'
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 40)
    const built = build(scene, camera)
    const size = () => {
      const w = el.clientWidth || 300, h = el.clientHeight || 170
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(el)
    let raf = 0
    const t0 = performance.now()
    let last = 0
    const frame = (now = 0) => {
      if (!calm) raf = requestAnimationFrame(frame)
      if (!calm && (document.hidden || now - last < 33)) return // about 30 frames a second, nothing while the tab is hidden
      last = now
      built.update(calm ? 1.2 : (performance.now() - t0) / 1000)
      renderer.render(scene, camera)
    }
    frame()
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose?.()
        ;(Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose())
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [id])
  return <div ref={host} className="h-full w-full" />
}
