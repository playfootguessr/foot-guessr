import * as THREE from 'three'

/**
 * Building blocks for the season scenes. Everything here is drawn in code (shapes, small canvas textures),
 * so there are no downloaded assets and no licences. Characters are generic: no real faces, crests or sponsors.
 */
export type V3 = [number, number, number]
export type Built = { update: (t: number) => void }
export type Ctx = { scene: THREE.Scene; cam: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer }
export type Builder = (c: Ctx) => Built

export const ease = (t: number) => t * t * (3 - 2 * t)
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
/** 0 before a, 1 after b, smooth in between. */
export const seg = (t: number, a: number, b: number) => ease(clamp01((t - a) / (b - a)))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k

// ---------- materials, geometry, textures ----------
let ramp: THREE.DataTexture | null = null
function gradient() {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([85, 85, 85, 255, 160, 160, 160, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat)
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter
    ramp.needsUpdate = true
  }
  return ramp
}
const matCache = new Map<string, THREE.Material>()
export function toon(color: number, extra: THREE.MeshToonMaterialParameters = {}) {
  const key = `${color}`
  if (!Object.keys(extra).length) {
    const hit = matCache.get(key)
    if (hit) return hit as THREE.MeshToonMaterial
  }
  const m = new THREE.MeshToonMaterial({ color, gradientMap: gradient(), ...extra })
  if (!Object.keys(extra).length) matCache.set(key, m)
  return m
}
export const lambert = (color: number, extra: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color, ...extra })
export const glowMat = (color: number) => new THREE.MeshBasicMaterial({ color })

const geoCache = new Map<string, THREE.BufferGeometry>()
export function geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geoCache.get(key) as T | undefined
  if (!g) geoCache.set(key, (g = make()))
  return g
}
export function add<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x = 0, y = 0, z = 0): T {
  o.position.set(x, y, z)
  parent.add(o)
  return o
}
export const box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m)
export const cyl = (rt: number, rb: number, h: number, m: THREE.Material, seg_ = 12) => new THREE.Mesh(geo(`c${rt},${rb},${h},${seg_}`, () => new THREE.CylinderGeometry(rt, rb, h, seg_)), m)
export const sph = (r: number, m: THREE.Material, w = 12, h = 9) => new THREE.Mesh(geo(`s${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h)), m)
export const plane = (w: number, h: number, m: THREE.Material) => new THREE.Mesh(geo(`p${w},${h}`, () => new THREE.PlaneGeometry(w, h)), m)
/** A capsule whose top end sits at the origin and hangs down (used for limbs). */
function limb(r: number, len: number, m: THREE.Material) {
  const g = geo(`l${r},${len}`, () => new THREE.CapsuleGeometry(r, len, 3, 8).translate(0, -(len / 2 + r), 0))
  return new THREE.Mesh(g, m)
}

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  draw(g, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
const texCache = new Map<string, THREE.Texture>()
function cached(key: string, make: () => THREE.Texture) {
  let t = texCache.get(key)
  if (!t) texCache.set(key, (t = make()))
  return t
}
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0')

const glowTex = () =>
  cached('glow', () =>
    canvasTex(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
      r.addColorStop(0, 'rgba(255,255,255,1)')
      r.addColorStop(0.25, 'rgba(255,255,255,.45)')
      r.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = r
      g.fillRect(0, 0, 64, 64)
    }),
  )
export function glowSprite(color: number, size: number, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false }))
  s.scale.set(size, size, 1)
  return s
}
const blobTex = () =>
  cached('blob', () =>
    canvasTex(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
      r.addColorStop(0, 'rgba(0,0,0,.6)')
      r.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = r
      g.fillRect(0, 0, 64, 64)
    }),
  )
export function blob(size: number) {
  const m = new THREE.Mesh(geo(`blob${size}`, () => new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false }))
  m.position.y = 0.012
  m.renderOrder = 1
  return m
}

// ---------- sky, god rays, tactics board ----------
/** A night sky with a glow at the horizon and soft clouds. */
function skyTexture(base: number) {
  return canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h)
    gr.addColorStop(0, '#050a1f')
    gr.addColorStop(0.55, hex(base))
    gr.addColorStop(1, '#2a4a8a')
    g.fillStyle = gr
    g.fillRect(0, 0, w, h)
    let q = 11
    const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 16; i++) {
      g.fillStyle = `rgba(130,160,230,${0.05 + rnd() * 0.08})`
      g.beginPath()
      g.ellipse(rnd() * w, 20 + rnd() * h * 0.6, 30 + rnd() * 50, 8 + rnd() * 14, 0, 0, 7)
      g.fill()
    }
  })
}
const raysTex = () =>
  cached('rays', () =>
    canvasTex(256, 256, (g) => {
      g.translate(128, 128)
      for (let i = 0; i < 18; i++) {
        g.save()
        g.rotate((i / 18) * Math.PI * 2 + (i % 3) * 0.05)
        const gr = g.createLinearGradient(0, 0, 128, 0)
        gr.addColorStop(0, 'rgba(255,255,255,.75)')
        gr.addColorStop(1, 'rgba(255,255,255,0)')
        g.fillStyle = gr
        g.beginPath()
        g.moveTo(0, 0)
        g.lineTo(128, -(3 + (i % 4) * 3))
        g.lineTo(128, 3 + (i % 4) * 3)
        g.fill()
        g.restore()
      }
    }),
  )
/** Glowing rays that burst out of a point (behind a trophy, at a tunnel mouth, around a lamp). */
export function raySprite(color: number, size: number, opacity = 0.6) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: raysTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false }))
  s.scale.set(size, size, 1)
  return s
}
/** A floating glowing tactics board: pitch lines, crosses, circles and arrows. */
export function tacticsBoard(parent: THREE.Object3D, w = 2.4, color = '#cfe3ff') {
  const m = plane(w, w * 0.62, new THREE.MeshBasicMaterial({
    map: canvasTex(256, 160, (g, cw, ch) => {
      g.strokeStyle = color
      g.fillStyle = color
      g.lineWidth = 2
      g.strokeRect(6, 6, cw - 12, ch - 12)
      g.beginPath(); g.moveTo(cw / 2, 6); g.lineTo(cw / 2, ch - 6); g.stroke()
      g.beginPath(); g.arc(cw / 2, ch / 2, 22, 0, 7); g.stroke()
      g.strokeRect(6, ch / 2 - 34, 36, 68)
      g.strokeRect(cw - 42, ch / 2 - 34, 36, 68)
      g.font = 'bold 18px system-ui'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      for (const [x, y] of [[60, 40], [90, 110], [150, 60], [180, 120]]) g.fillText('×', x, y)
      for (const [x, y] of [[120, 90], [200, 50], [70, 75]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.stroke() }
      g.beginPath(); g.moveTo(66, 44); g.quadraticCurveTo(100, 20, 142, 56); g.stroke()
      g.beginPath(); g.moveTo(126, 88); g.quadraticCurveTo(170, 130, 196, 58); g.stroke()
    }),
    transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }))
  parent.add(m)
  return m
}
/** The captain's armband on the left upper arm. */
export function armbandOn(r: Rig) {
  const band = add(r.shL, new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.016, 6, 16), new THREE.MeshBasicMaterial({ color: 0xffd400 })), 0, -0.07, 0)
  band.rotation.x = Math.PI / 2
  const glow = glowSprite(0xffd400, 0.4, 0.6)
  r.shL.add(glow)
  glow.position.set(-0.02, -0.07, 0)
  return { band, glow }
}

// ---------- stage, lights, fog ----------
export function stage(scene: THREE.Scene, o: { clouds?: boolean; sky: number; fog?: [number, number]; ground?: number; key?: number; keyI?: number; rim?: number; rimI?: number; fill?: number }) {
  scene.background = o.clouds ? skyTexture(o.sky) : new THREE.Color(o.sky)
  const f = o.fog ?? [10, 30]
  scene.fog = new THREE.Fog(o.sky, f[0], f[1])
  scene.add(new THREE.HemisphereLight(o.fill ?? 0x9db4ff, o.ground ?? 0x1a3a1c, 1.4))
  const key = new THREE.DirectionalLight(o.key ?? 0xfff2de, o.keyI ?? 2.4)
  key.position.set(3, 6, 5)
  scene.add(key)
  const rim = new THREE.DirectionalLight(o.rim ?? 0xffc27a, o.rimI ?? 2.4)
  rim.position.set(-4, 3, -5)
  scene.add(rim)
}

// ---------- pitch ----------
const GOAL_Z = -3.6
export function turfTexture(withBox: boolean) {
  return cached(`turf${withBox}`, () =>
    canvasTex(768, 576, (g, w, h) => {
      const upz = w / 18 // pixels per world unit
      for (let i = 0; i < 12; i++) {
        g.fillStyle = i % 2 ? '#2a8a3f' : '#2f9847'
        g.fillRect(0, (i * h) / 12, w, h / 12 + 1)
      }
      for (let i = 0; i < 700; i++) {
        g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,30,0,.05)'
        g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2)
      }
      for (let i = 0; i < 70; i++) {
        g.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,40,0,.08)'
        g.beginPath()
        const x0 = Math.random() * w, y0 = Math.random() * h
        g.moveTo(x0, y0)
        g.lineTo(x0 + 40 + Math.random() * 90, y0 + Math.random() * 50 - 20)
        g.lineTo(x0 + Math.random() * 60 - 20, y0 + 40 + Math.random() * 70)
        g.fill()
      }
      g.strokeStyle = 'rgba(255,255,255,.92)'
      g.lineWidth = 4
      const X = (x: number) => w / 2 + x * upz
      const Z = (z: number) => h / 2 + z * upz
      if (!withBox) {
        g.strokeRect(X(-8), Z(-6), 16 * upz, 12 * upz)
        return
      }
      g.beginPath()
      g.moveTo(0, Z(GOAL_Z))
      g.lineTo(w, Z(GOAL_Z))
      g.stroke()
      g.strokeRect(X(-4.5), Z(GOAL_Z), 9 * upz, 4 * upz)
      g.strokeRect(X(-2.5), Z(GOAL_Z), 5 * upz, 1.4 * upz)
      g.fillStyle = 'rgba(255,255,255,.92)'
      g.beginPath()
      g.arc(X(0), Z(GOAL_Z + 2.4), 6, 0, 7)
      g.fill()
      g.beginPath()
      g.arc(X(0), Z(GOAL_Z + 2.4), 1.6 * upz, 0.62, Math.PI - 0.62)
      g.stroke()
    }),
  )
}
export function turf(scene: THREE.Scene, withBox = true) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(18, 13.5).rotateX(-Math.PI / 2), lambert(0xffffff, { map: turfTexture(withBox) }))
  scene.add(m)
  add(scene, new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), lambert(0x1f6a33)), 0, -0.02, 0)
  return m
}
export { GOAL_Z }

const netTex = () =>
  cached('net', () =>
    canvasTex(128, 64, (g, w, h) => {
      g.strokeStyle = 'rgba(255,255,255,.85)'
      g.lineWidth = 2
      for (let x = 0; x <= w; x += 8) {
        g.beginPath()
        g.moveTo(x, 0)
        g.lineTo(x, h)
        g.stroke()
      }
      for (let y = 0; y <= h; y += 8) {
        g.beginPath()
        g.moveTo(0, y)
        g.lineTo(w, y)
        g.stroke()
      }
    }),
  )
/** A goal with a textured net. `ripple(t0, t)` shakes the back net after a goal. */
export function goal(parent: THREE.Object3D, x: number, z: number) {
  const g = new THREE.Group()
  const white = toon(0xf4f6ff)
  add(g, cyl(0.045, 0.045, 1.35, white, 8), -2, 0.675)
  add(g, cyl(0.045, 0.045, 1.35, white, 8), 2, 0.675)
  const bar = add(g, cyl(0.045, 0.045, 4.09, white, 8), 0, 1.35)
  bar.rotation.z = Math.PI / 2
  const nm = new THREE.MeshBasicMaterial({ map: netTex(), transparent: true, side: THREE.DoubleSide, alphaTest: 0.2, opacity: 0.8 })
  nm.map!.wrapS = nm.map!.wrapT = THREE.RepeatWrapping
  const backGeo = new THREE.PlaneGeometry(4, 1.35, 20, 8)
  const back = add(g, new THREE.Mesh(backGeo, nm), 0, 0.675, -0.9)
  const base = (backGeo.attributes.position as THREE.BufferAttribute).array.slice()
  const top = add(g, new THREE.Mesh(new THREE.PlaneGeometry(4, 0.9), nm), 0, 1.35, -0.45)
  top.rotation.x = Math.PI / 2
  for (const s of [-1, 1]) {
    const side = add(g, new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.35), nm), s * 2, 0.675, -0.45)
    side.rotation.y = Math.PI / 2
  }
  const rear = add(g, cyl(0.025, 0.025, 4, white, 6), 0, 0.02, -0.9)
  rear.rotation.z = Math.PI / 2
  g.position.set(x, 0, z)
  parent.add(g)
  return {
    group: g,
    ripple(dt: number) {
      const p = backGeo.attributes.position as THREE.BufferAttribute
      const live = dt > 0 && dt < 2.2
      for (let i = 0; i < p.count; i++) {
        const bx = base[i * 3], by = base[i * 3 + 1]
        const d = Math.hypot(bx - 1.2, by - 0.25)
        p.setZ(i, live ? Math.sin(dt * 14 - d * 3) * 0.2 * Math.exp(-dt * 2.2) * Math.exp(-d * 0.5) - 0.12 * Math.exp(-dt * 3) : 0)
      }
      p.needsUpdate = true
      void back
    },
  }
}

// ---------- characters ----------
export type Kit = { shirt: number; shorts: number; socks: number; trim?: number; hoops?: boolean; num?: number; skin?: number; hair?: number; boots?: number }
export type Rig = {
  root: THREE.Group; hips: THREE.Group; torso: THREE.Group; head: THREE.Group
  shL: THREE.Group; shR: THREE.Group; elL: THREE.Group; elR: THREE.Group
  hpL: THREE.Group; hpR: THREE.Group; knL: THREE.Group; knR: THREE.Group
}
const kitTex = (shirt: number, trim: number, hoops: boolean) =>
  cached(`kit${shirt}${trim}${hoops}`, () =>
    canvasTex(64, 32, (g, w, h) => {
      g.fillStyle = hex(shirt)
      g.fillRect(0, 0, w, h)
      g.fillStyle = hex(trim)
      if (hoops) for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 8, h)
      else g.fillRect(0, h - 4, w, 4)
    }),
  )
const numTex = (n: number, color: number) =>
  cached(`num${n}${color}`, () =>
    canvasTex(64, 64, (g) => {
      g.fillStyle = hex(color)
      g.font = 'bold 46px system-ui, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(String(n), 32, 34)
    }),
  )
export const SKINS = [0xf1c9a5, 0xd9a47a, 0xa86f4a, 0x6f4730]
export function player(k: Kit): Rig {
  const skin = toon(k.skin ?? SKINS[0])
  const shirt = toon(0xffffff, { map: kitTex(k.shirt, k.trim ?? 0xffffff, !!k.hoops) })
  const sleeve = toon(k.shirt)
  const shorts = toon(k.shorts)
  const socks = toon(k.socks)
  const boot = toon(k.boots ?? 0x161922)
  const root = new THREE.Group()
  const hips = add(root, new THREE.Group(), 0, 0.52)
  add(hips, cyl(0.1, 0.105, 0.13, shorts, 10), 0, -0.01).scale.z = 0.7
  const torso = add(hips, new THREE.Group(), 0, 0.04)
  add(torso, cyl(0.118, 0.098, 0.31, shirt, 12), 0, 0.15).scale.z = 0.62
  if (k.num !== undefined) {
    const n = add(torso, plane(0.13, 0.13, new THREE.MeshBasicMaterial({ map: numTex(k.num, k.trim ?? 0xffffff), transparent: true, depthWrite: false })), 0, 0.17, -0.078)
    n.rotation.y = Math.PI
  }
  add(torso, cyl(0.032, 0.035, 0.05, skin, 8), 0, 0.33)
  const head = add(torso, new THREE.Group(), 0, 0.4)
  add(head, sph(0.076, skin, 14, 10)).scale.set(0.95, 1.08, 1)
  const hair = add(head, new THREE.Mesh(geo('hair', () => new THREE.SphereGeometry(0.082, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)), toon(k.hair ?? 0x2a1c14)), 0, 0.006, -0.006)
  hair.rotation.x = -0.32
  for (const s of [-1, 1]) add(head, sph(0.011, toon(0x14161c), 6, 5), s * 0.03, 0.012, 0.07)
  const mkArm = (s: number) => {
    const sh = add(torso, new THREE.Group(), s * 0.15, 0.285)
    add(sh, limb(0.036, 0.11, sleeve))
    const el = add(sh, new THREE.Group(), 0, -0.18)
    add(el, limb(0.03, 0.1, skin))
    add(el, sph(0.034, skin, 8, 6), 0, -0.175)
    return [sh, el] as const
  }
  const [shL, elL] = mkArm(-1)
  const [shR, elR] = mkArm(1)
  const mkLeg = (s: number) => {
    const hp = add(hips, new THREE.Group(), s * 0.062, -0.02)
    add(hp, limb(0.05, 0.14, skin))
    const kn = add(hp, new THREE.Group(), 0, -0.24)
    add(kn, limb(0.042, 0.14, socks))
    add(kn, box(0.08, 0.05, 0.17, boot), 0, -0.255, 0.04)
    return [hp, kn] as const
  }
  const [hpL, knL] = mkLeg(-1)
  const [hpR, knR] = mkLeg(1)
  root.add(blob(0.55))
  return { root, hips, torso, head, shL, shR, elL, elR, hpL, hpR, knL, knR }
}
/** Angles are "forward" in radians: a leg or arm swinging toward the way the figure faces (+z). */
export function limbs(r: Rig, a: { hl?: number; hr?: number; kl?: number; kr?: number; sl?: number; sr?: number; el?: number; er?: number }) {
  if (a.hl !== undefined) r.hpL.rotation.x = -a.hl
  if (a.hr !== undefined) r.hpR.rotation.x = -a.hr
  if (a.kl !== undefined) r.knL.rotation.x = a.kl
  if (a.kr !== undefined) r.knR.rotation.x = a.kr
  if (a.sl !== undefined) r.shL.rotation.x = -a.sl
  if (a.sr !== undefined) r.shR.rotation.x = -a.sr
  if (a.el !== undefined) r.elL.rotation.x = -a.el
  if (a.er !== undefined) r.elR.rotation.x = -a.er
}
export function run(r: Rig, phase: number, amp = 1, lean = 0.18) {
  const s = Math.sin(phase), c = Math.cos(phase)
  limbs(r, {
    hl: s * 0.85 * amp, hr: -s * 0.85 * amp,
    kl: 0.15 + Math.max(0, -c) * 1.25 * amp, kr: 0.15 + Math.max(0, c) * 1.25 * amp,
    sl: -s * 0.8 * amp, sr: s * 0.8 * amp, el: 1.1 * amp, er: 1.1 * amp,
  })
  r.torso.rotation.x = lean * amp
  r.torso.rotation.y = s * 0.18 * amp
  r.hips.position.y = 0.52 - Math.abs(s) * 0.03 * amp
}
export function stand(r: Rig, t = 0, breathe = 1) {
  limbs(r, { hl: 0, hr: 0, kl: 0, kr: 0, sl: 0.05, sr: 0.05, el: 0.15, er: 0.15 })
  r.torso.rotation.set(Math.sin(t * 1.6) * 0.012 * breathe, 0, 0)
  r.hips.position.y = 0.52
}
/** Sitting with the hips at seat height; knees forward. */
export function sit(r: Rig, seat: number) {
  limbs(r, { hl: 1.5, hr: 1.5, kl: 1.5, kr: 1.5 })
  r.root.position.y = seat - 0.52 + 0.02
}
export function cheer(r: Rig, t: number, power = 1) {
  const j = Math.abs(Math.sin(t * 6))
  limbs(r, { sl: 2.9, sr: 2.9, el: 0.3 + Math.sin(t * 12) * 0.2, er: 0.3 + Math.cos(t * 12) * 0.2, hl: 0.2 * j, hr: 0.2 * j, kl: 0.5 * j, kr: 0.5 * j })
  r.shL.rotation.z = -0.35
  r.shR.rotation.z = 0.35
  r.root.position.y = j * 0.2 * power
  r.torso.rotation.x = -0.08
}
export function resetArms(r: Rig) {
  r.shL.rotation.z = r.shR.rotation.z = 0
}
/** Lies the whole body over, pivoting about the feet. k: 0 upright, 1 flat on the front (positive) or back (negative). */
export function topple(r: Rig, k: number) {
  r.root.rotation.x = k * 1.45
  r.root.position.y = Math.abs(k) * 0.07
}

// ---------- ball ----------
export function ball(r = 0.1) {
  const g = geo('ball', () => {
    const i = new THREE.IcosahedronGeometry(1, 1).toNonIndexed()
    const n = i.attributes.position.count / 3
    const col = new Float32Array(n * 9)
    for (let f = 0; f < n; f++) {
      const dark = f % 4 === 0 && Math.floor(f / 4) % 2 === 0 ? 0.12 : 1
      for (let v = 0; v < 9; v++) col[f * 9 + v] = dark
    }
    i.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return i
  })
  const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradient() }))
  m.scale.setScalar(r)
  return m
}

// ---------- crowd, stands, floodlights, ad boards ----------
function rng(seed: number) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
const adTex = (words: string[], palette: number[]) =>
  cached(`ad${words.join()}${palette.join()}`, () =>
    canvasTex(512, 32, (g, w, h) => {
      const cw = w / words.length
      words.forEach((s, i) => {
        g.fillStyle = hex(palette[i % palette.length])
        g.fillRect(i * cw, 0, cw, h)
        g.fillStyle = '#fff'
        g.font = 'bold 20px system-ui, sans-serif'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(s, i * cw + cw / 2, h / 2 + 1, cw - 10)
      })
    }),
  )
export function adBoard(parent: THREE.Object3D, width: number, x: number, y: number, z: number, words: string[], palette: number[], rotY = 0) {
  const m = plane(width, width / 16, new THREE.MeshBasicMaterial({ map: adTex(words, palette) }))
  m.position.set(x, y, z)
  m.rotation.y = rotY
  parent.add(m)
  return m
}
export type Crowd = { group: THREE.Group; update: (t: number, excite: number) => void }
/** A tiered stand with an instanced crowd that sways, jumps and flashes. Faces +z by default. */
export function stands(parent: THREE.Object3D, o: { x: number; z: number; w: number; rows?: number; rotY?: number; colors: number[]; seed?: number; flashes?: number }): Crowd {
  const rows = o.rows ?? 5
  const g = new THREE.Group()
  const conc = lambert(0x2c3347)
  for (let r = 0; r < rows; r++) add(g, box(o.w, 0.5, 0.9, conc), 0, r * 0.5 + 0.25, -r * 0.9)
  add(g, box(o.w, rows * 0.5 + 1.6, 0.2, lambert(0x1d2234)), 0, (rows * 0.5 + 1.6) / 2, -rows * 0.9 - 0.2)
  add(g, box(o.w + 0.4, 0.12, rows * 0.9 + 0.5, lambert(0x151a2a)), 0, rows * 0.5 + 1.5, -rows * 0.45)
  const per = Math.floor(o.w / 0.44)
  const n = per * rows
  const bodies = new THREE.InstancedMesh(geo('cbody', () => new THREE.CapsuleGeometry(0.1, 0.2, 2, 6)), new THREE.MeshLambertMaterial({ emissive: 0x3a3a52 }), n)
  const heads = new THREE.InstancedMesh(geo('chead', () => new THREE.SphereGeometry(0.08, 8, 6)), new THREE.MeshLambertMaterial({ emissive: 0x3a3028 }), n)
  const rnd = rng(o.seed ?? 7)
  const ph: number[] = [], base: V3[] = []
  const col = new THREE.Color()
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < per; i++) {
      const k = r * per + i
      base.push([-o.w / 2 + 0.3 + i * ((o.w - 0.6) / per) + rnd() * 0.12, r * 0.5 + 0.5 + 0.2, -r * 0.9 + 0.1])
      ph.push(rnd() * 6.28)
      bodies.setColorAt(k, col.setHex(o.colors[Math.floor(rnd() * o.colors.length)]))
      heads.setColorAt(k, col.setHex(SKINS[Math.floor(rnd() * SKINS.length)]))
    }
  g.add(bodies, heads)
  const fl: THREE.Sprite[] = []
  const flashCount = o.flashes ?? 10
  for (let i = 0; i < flashCount; i++) {
    const s = glowSprite(0xffffff, 0.5, 0.95)
    s.position.set((rnd() - 0.5) * (o.w - 1), 0.9 + rnd() * rows * 0.5, -rnd() * rows * 0.9)
    s.userData.p = rnd() * 9
    g.add(s)
    fl.push(s)
  }
  const d = new THREE.Object3D()
  const update = (t: number, excite: number) => {
    for (let k = 0; k < n; k++) {
      const [bx, by, bz] = base[k]
      const hop = Math.max(0, Math.sin(t * (4 + (ph[k] % 2)) + ph[k])) * 0.14 * excite
      const sway = Math.sin(t * 1.5 + ph[k]) * 0.02
      d.position.set(bx + sway, by + hop, bz)
      d.rotation.set(0, 0, sway)
      d.updateMatrix()
      bodies.setMatrixAt(k, d.matrix)
      d.position.set(bx + sway, by + 0.27 + hop, bz)
      d.updateMatrix()
      heads.setMatrixAt(k, d.matrix)
    }
    bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true
    for (const s of fl) s.scale.setScalar(Math.pow(Math.max(0, Math.sin(t * 1.7 + s.userData.p)), 30) * 0.9 * (0.4 + excite))
  }
  update(0, 0)
  g.position.set(o.x, 0, o.z)
  g.rotation.y = o.rotY ?? 0
  parent.add(g)
  return { group: g, update }
}
export function floodlight(parent: THREE.Object3D, x: number, z: number, aim: V3, color = 0xfff0cc, cone = true) {
  const g = new THREE.Group()
  add(g, cyl(0.07, 0.11, 6.5, lambert(0x3a4260), 6), 0, 3.25)
  const head = add(g, box(1.3, 0.9, 0.12, lambert(0x2a3048)), 0, 6.6)
  const lamps = new THREE.InstancedMesh(geo('lamp', () => new THREE.BoxGeometry(0.22, 0.2, 0.05)), glowMat(color), 12)
  const dm = new THREE.Object3D()
  for (let i = 0; i < 12; i++) { dm.position.set(-0.45 + (i % 4) * 0.3, -0.3 + Math.floor(i / 4) * 0.3, 0.08); dm.updateMatrix(); lamps.setMatrixAt(i, dm.matrix) }
  head.add(lamps)
  g.add(glowSprite(color, 4.2, 0.9)).position.set(0, 6.6, 0.35)
  g.add(raySprite(color, 5.5, 0.5)).position.set(0, 6.6, 0.4)
  g.position.set(x, 0, z)
  g.lookAt(x + (aim[0] - x) * 0.001, 0, z + (aim[2] - z) * 0.001)
  g.rotation.y = Math.atan2(aim[0] - x, aim[2] - z)
  parent.add(g)
  if (cone) {
    const len = Math.hypot(aim[0] - x, aim[1] - 6.6, aim[2] - z)
    const c = new THREE.Mesh(
      geo('lcone', () => new THREE.ConeGeometry(1, 1, 16, 1, true).translate(0, -0.5, 0)),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    )
    c.position.set(x, 6.6, z)
    c.scale.set(len * 0.35, len, len * 0.35)
    c.lookAt(aim[0], aim[1], aim[2])
    c.rotateX(Math.PI / 2)
    parent.add(c)
  }
  return g
}

// ---------- particles ----------
/** Confetti, grass or sparks: instanced flat bits flying on simple physics, computed from time (so loops are exact). */
export function sprinkle(parent: THREE.Object3D, n: number, colors: number[], size = 0.07, seed = 3) {
  const mesh = new THREE.InstancedMesh(geo('bit', () => new THREE.PlaneGeometry(1, 0.6)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n)
  mesh.frustumCulled = false
  const rnd = rng(seed)
  const col = new THREE.Color()
  const v: V3[] = []
  const sp: number[] = []
  for (let i = 0; i < n; i++) {
    mesh.setColorAt(i, col.setHex(colors[i % colors.length]))
    v.push([rnd() - 0.5, rnd(), rnd() - 0.5])
    sp.push(2 + rnd() * 8)
  }
  parent.add(mesh)
  const d = new THREE.Object3D()
  return {
    mesh,
    /** dt: seconds since the burst. speed: launch speed. rain: also spread over a box of that width at the top (confetti). */
    update(dt: number, origin: V3, speed: number, gravity = 5, life = 2.4, rain = 0) {
      for (let i = 0; i < n; i++) {
        const [a, b, c] = v[i]
        let x = origin[0], y = origin[1], z = origin[2]
        if (dt > 0 && dt < life) {
          const s = speed * (0.4 + b)
          x += a * s * dt * 2 + (rain ? a * rain : 0)
          z += c * s * dt * 2 + (rain ? c * rain : 0)
          y += (0.3 + b) * s * dt - 0.5 * gravity * dt * dt * (rain ? 0.12 : 1)
          const flutter = rain ? Math.sin(dt * 4 + i) * 0.08 : 0
          x += flutter
          d.position.set(x, Math.max(y, 0.02), z)
          d.rotation.set(dt * sp[i], dt * sp[i] * 0.7, i)
          d.scale.setScalar(size * (1 - dt / life * 0.4))
        } else d.scale.setScalar(0)
        d.updateMatrix()
        mesh.setMatrixAt(i, d.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}

// ---------- camera ----------
export type Shot = { at: number; from: V3; to: V3; look: V3; lookTo?: V3 }
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3()
/** A cut or a dolly per shot: `from`→`to` over the shot, looking at `look`→`lookTo`. Shots are sorted by `at`. */
export function cameraWork(cam: THREE.PerspectiveCamera, loop: number, shots: Shot[], t: number, shake = 0) {
  const k = t % loop
  let i = shots.length - 1
  while (i > 0 && shots[i].at > k) i--
  const s = shots[i]
  const end = i + 1 < shots.length ? shots[i + 1].at : loop
  const u = ease(clamp01((k - s.at) / (end - s.at)))
  cam.position.set(lerp(s.from[0], s.to[0], u), lerp(s.from[1], s.to[1], u), lerp(s.from[2], s.to[2], u))
  const lt = s.lookTo ?? s.look
  tmpA.set(lerp(s.look[0], lt[0], u), lerp(s.look[1], lt[1], u), lerp(s.look[2], lt[2], u))
  if (shake) tmpA.add(tmpB.set(Math.sin(t * 61) * shake, Math.cos(t * 53) * shake, 0))
  cam.lookAt(tmpA)
}

/** Story time from real time, with the story span [a, b] played `f` times slower. Returns the loop length too. */
export function slowmo(t: number, loop: number, a: number, b: number, f: number) {
  const total = loop + (b - a) * (f - 1)
  const r = t % total
  const s = r < a ? r : r < a + (b - a) * f ? a + (r - a) / f : r - (b - a) * (f - 1)
  return { s, total }
}
