import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import {
  add, adBoard, ball, box, cameraWork, canvasTex, clamp01, cyl, floodlight, glowMat, raySprite, tacticsBoard, glowSprite, goal, lambert, lerp, plane,
  seg, slowmo, sph, sprinkle, stage, stands, toon, turf, type Builder, type Kit, GOAL_Z, SKINS,
} from './kit'
import { actor, attach, type Actor } from './actors'

// A generic palette: no real clubs, crests or sponsors.
const RED: Kit = { shirt: 0xd9473f, shorts: 0xf4f4f4, socks: 0xd9473f, trim: 0xffffff }
const BLUE: Kit = { shirt: 0x2f6df0, shorts: 0x1b2a6b, socks: 0x2f6df0, trim: 0xffffff }
const REF: Kit = { shirt: 0xf2d230, shorts: 0x15171f, socks: 0x15171f, trim: 0x15171f }
const KEEPER: Kit = { shirt: 0x39c26a, shorts: 0x15171f, socks: 0x15171f, trim: 0x15171f }
const fixedYaw = (r: Actor, from: THREE.Vector3, to: THREE.Vector3) => (r.root.rotation.y = Math.atan2(to.x - from.x, to.z - from.z))
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

// Clips from the CC0 Quaternius figure, plus small bone adjustments on top (forward = negative x for arms and legs).
const idle = (a: Actor, t: number) => a.at('Idle_Loop', t)
const jog = (a: Actor, t: number) => a.at('Jog_Fwd_Loop', t)
const sprint = (a: Actor, t: number) => a.at('Sprint_Loop', t)
const walk = (a: Actor, t: number) => a.at('Walk_Loop', t)
const sitting = (a: Actor, t: number) => a.at('Sitting_Idle_Loop', t)
const talking = (a: Actor, t: number) => a.at('Sitting_Talking_Loop', t)
const rot = (a: Actor, bone: string, axis: 'x' | 'y' | 'z', v: number) => a.overlay(bone, axis, v)
const armsUp = (a: Actor, k: number, both = true) => {
  rot(a, 'upper_arm.R', 'x', -2.9 * k)
  if (both) rot(a, 'upper_arm.L', 'x', -2.9 * k)
}
/** Right-foot kick on top of any standing clip. k in 0..1; contact near 0.55. */
function kick(a: Actor, k: number) {
  const s = seg(k, 0.15, 0.55), f = seg(k, 0.55, 0.9)
  rot(a, 'thigh.R', 'x', lerp(0.9, -1.3, s) * (1 - f * 0.4))
  rot(a, 'shin.R', 'x', lerp(1.3, 0.1, s))
  rot(a, 'spine.002', 'x', lerp(-0.1, 0.2, s))
}
/** The captain's armband around the left upper arm. */
function armbandOn(a: Actor) {
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.017, 6, 16), new THREE.MeshBasicMaterial({ color: 0xffd400 }))
  band.rotation.x = Math.PI / 2
  const { bone, unit } = attach(a, 'upper_arm.L', band)
  band.position.y = bone.children[0] ? bone.children[0].position.length() * 0.5 : 0.2 * unit
  const glow = glowSprite(0xffd400, 0.4, 0.6)
  attach(a, 'upper_arm.L', glow)
  glow.position.y = band.position.y
  return { band, glow }
}
function envMap(c: { scene: THREE.Scene; renderer: THREE.WebGLRenderer }) {
  const pm = new THREE.PMREMGenerator(c.renderer)
  const env = new RoomEnvironment()
  c.scene.environment = pm.fromScene(env, 0.04).texture
  pm.dispose()
  env.dispose()
}

/** Pitch, a stand behind the goal and one along the side, boards, floodlights. */
function arena(scene: THREE.Scene, colors: number[], opts: { box?: boolean; lights?: boolean } = {}) {
  turf(scene, opts.box ?? true)
  const back = stands(scene, { x: 0, z: -6.4, w: 17, rows: 5, colors, seed: 3, flashes: 12 })
  const side = stands(scene, { x: -9.4, z: 0, w: 13, rows: 4, rotY: Math.PI / 2, colors, seed: 9, flashes: 6 })
  const words = ['PLAY', 'GOAL', 'ONE SEASON', 'FANS', 'FOOTBALL GUESSR', 'TEAM']
  adBoard(scene, 16, 0, 0.5, -5.55, words, [0x1f4fa8, 0xc23b3b, 0x26864a, 0x6a3fb5])
  adBoard(scene, 12, -8.2, 0.38, 0, [...words].reverse(), [0x26864a, 0x1f4fa8, 0xc23b3b], Math.PI / 2)
  if (opts.lights !== false) {
    floodlight(scene, -9, -8, [0, 0, 1])
    floodlight(scene, 9, -8, [0, 0, 1])
  }
  return (t: number, ex: number) => {
    back.update(t, ex)
    side.update(t, ex * 0.8)
  }
}

export const SCENES: Record<string, Builder> = {
  // August: on the bench while the training pitch lives on without you
  preseason({ scene, cam }) {
    stage(scene, { clouds: true, sky: 0x1a2447, fog: [9, 28], key: 0xffd9a8, keyI: 2.2 })
    const crowd = arena(scene, [0x59627f, 0x8b4a4a, 0x3b5b8b], { box: false })
    stands(scene, { x: 0, z: 9, w: 18, rows: 4, rotY: Math.PI, colors: [0x59627f, 0x8b4a4a, 0x3b5b8b], seed: 2, flashes: 3 }).update(0, 0.2)
    const bench = new THREE.Group()
    // measured on Sitting_Idle: seat underside y 0.247; the shins hang straight down about 0.06 in front of the root, calves reaching back
    // to the root. So the seat top is 0.245 and its front edge stops 0.01 behind the root (world z 2.56), clear of the calves.
    add(bench, box(2.2, 0.08, 0.32, toon(0xb98a58)), 0, 0.205, 0.12)
    for (const y of [0.42, 0.6]) add(bench, box(2.2, 0.08, 0.04, toon(0xb98a58)), 0, y, 0.3)
    for (const x of [-1, 1]) add(bench, box(0.06, 0.165, 0.26, toon(0x2b2f45)), x, 0.0825, 0.12)
    add(bench, box(2.5, 0.05, 0.9, lambert(0x2a3350, { transparent: true, opacity: 0.55 })), 0, 1.5, 0.1)
    for (const x of [-1.2, 1.2]) add(bench, box(0.05, 1.5, 0.05, toon(0xdfe4f5)), x, 0.75, 0.3)
    add(scene, bench, -0.6, 0, 2.6)
    const me = actor(RED)
    me.root.position.set(-0.9, 0, 2.55)
    me.root.rotation.y = Math.PI
    scene.add(me.root)
    const a = actor({ ...BLUE, skin: SKINS[1] }), b = actor({ ...BLUE, skin: SKINS[2] })
    a.root.position.set(-2.6, 0, -0.8)
    b.root.position.set(2.6, 0, -0.8)
    a.root.rotation.y = Math.PI / 2
    b.root.rotation.y = -Math.PI / 2
    scene.add(a.root, b.root)
    const bl = ball(0.1)
    scene.add(bl)
    const plan = tacticsBoard(scene, 2.2)
    plan.position.set(2.4, 1.9, 0.2)
    plan.rotation.y = -0.7
    return {
      update(t) {
        const T = 8, k = t % T
        plan.position.y = 1.9 + Math.sin(t * 1.2) * 0.05
        const cyc = (k % 4) / 4 // one pass every 2s, passes alternate direction
        const leg = Math.floor((k % 4) / 2)
        const u = ((k % 2) / 2)
        const from = leg === 0 ? -2.3 : 2.3
        bl.position.set(lerp(from, -from, seg(u, 0.25, 1)), 0.1 + Math.sin(seg(u, 0.25, 1) * Math.PI) * 0.35, -0.8)
        bl.rotation.z = t * 9
        void cyc
        const hit = (r: Actor, mine: boolean) => {
          idle(r, t)
          if (mine) kick(r, clamp01(u / 0.5))
        }
        hit(a, leg === 0)
        hit(b, leg === 1)
        // The bench player follows the ball with the head, then sighs and drops it.
        const sigh = seg(k, 5, 6.2) * (1 - seg(k, 7, 7.8))
        sitting(me, t)
        rot(me, 'head', 'y', (bl.position.x > 0 ? -0.5 : 0.5) * (1 - sigh))
        rot(me, 'head', 'x', sigh * 0.4)
        rot(me, 'spine.002', 'x', sigh * 0.14)
        crowd(t, 0.2)
        cameraWork(cam, T, [{ at: 0, from: [3.6, 1.5, 0.0], to: [2.6, 1.35, 0.5], look: [-0.9, 0.6, 2.5], lookTo: [-0.9, 0.65, 2.5] }, { at: 5, from: [2.0, 1.2, 0.6], to: [1.2, 1.1, 1.0], look: [-0.9, 0.65, 2.5] }], t)
      },
    }
  },

  // September: the foul inside the area
  penalty({ scene, cam }) {
    stage(scene, { clouds: true, sky: 0x0e1c2a, fog: [9, 28] })
    const crowd = arena(scene, [0xdfe3f0, 0xd9473f, 0x2f6df0, 0xf2d230])
    const g = goal(scene, 0, GOAL_Z)
    const keeper = actor(KEEPER)
    keeper.root.position.set(0.2, 0, GOAL_Z + 0.35)
    scene.add(keeper.root)
    const att = actor(RED), dfd = actor({ ...BLUE, skin: SKINS[2] }), ref = actor({ ...REF, hair: 0x888888 })
    att.root.rotation.order = dfd.root.rotation.order = 'YXZ'
    att.root.rotation.y = dfd.root.rotation.y = Math.PI
    scene.add(att.root, dfd.root, ref.root)
    const bl = ball(0.1)
    scene.add(bl)
    const grass = sprinkle(scene, 40, [0x2f9847, 0x23773a, 0x6a4a2a], 0.07, 5)
    const whistle = glowSprite(0xffffff, 0.8, 0)
    scene.add(whistle)
    const LOOP = 6.2
    return {
      update(t) {
        const { s } = slowmo(t, LOOP, 2.3, 3.0, 2.4)
        const k = s
        const hitT = 2.4
        // attacker dribbles into the area, the defender slides in from behind
        const ax = lerp(2.2, 0.3, seg(k, 0, hitT)), az = lerp(2.6, -0.9, seg(k, 0, hitT))
        const fall = seg(k, hitT, hitT + 0.55)
        att.root.position.set(ax - fall * 0.25, 0, az - fall * 0.5)
        att.root.rotation.x = 0 // the fall below sets these; reset them so the next loop starts upright
        if (k < hitT) sprint(att, k)
        else {
          att.at('Hit_Chest', 0.2)
          att.root.rotation.x = fall * 1.45
          att.root.position.y = fall * 0.2
        }
        const slide = seg(k, 2.0, 2.45)
        const dx = lerp(2.6, 0.45, seg(k, 0, 2.2)), dz = lerp(4.4, -0.2, seg(k, 0, 2.2))
        dfd.root.position.set(dx - slide * 0.15, 0, dz - slide * 0.6)
        dfd.root.rotation.x = 0
        if (k < 2.0) sprint(dfd, k)
        else {
          sprint(dfd, 0.1)
          dfd.root.rotation.x = -slide * 1.45
          dfd.root.position.y = slide * 0.17
        }
        bl.position.set(lerp(1.9, 0.2, seg(k, 0, hitT)) - fall * 0.2, 0.1, lerp(2.0, -1.4, seg(k, 0, hitT)) - seg(k, hitT, 4) * 1.2)
        bl.rotation.x = -k * 7
        grass.update(k - hitT, [0.3, 0.05, -1.0], 1.8, 7, 1.3)
        // keeper waits, referee runs in, points to the spot, blows
        idle(keeper, t)
        keeper.root.position.x = 0.2 + Math.sin(t * 1.2) * 0.25
        const rp = seg(k, 2.3, 3.6)
        const rx = lerp(-4.5, -1.1, rp), rz = lerp(3.2, -0.6, rp)
        ref.root.position.set(rx, 0, rz)
        if (rp < 1) jog(ref, k)
        else idle(ref, t)
        fixedYaw(ref, ref.root.position, rp < 1 ? V(-1.1, 0, -0.6) : V(0, 0, -1.2))
        if (rp >= 1) rot(ref, 'upper_arm.R', 'x', -1.55)
        whistle.position.set(rx, 0.9, rz + 0.1)
        ;(whistle.material as THREE.SpriteMaterial).opacity = Math.max(0, Math.sin((k - 3.5) * 8)) * (k > 3.5 && k < 4.3 ? 1 : 0)
        crowd(t, k > 3.6 ? 0.8 : 0.3)
        g.ripple(-1)
        cameraWork(cam, LOOP, [
          { at: 0, from: [4.8, 1.5, 3.8], to: [4.0, 1.3, 1.8], look: [0.4, 0.5, 0.6], lookTo: [0.3, 0.45, -0.7] },
          { at: 2.1, from: [1.7, 0.75, 0.8], to: [1.35, 0.7, 0.35], look: [0.2, 0.3, -0.9], lookTo: [0.15, 0.3, -1.0] },
          { at: 3.3, from: [-1.5, 1.25, 2.4], to: [-2.1, 1.35, 2.2], look: [-1, 0.7, -0.4] },
        ], k, k > 2.35 && k < 2.9 ? 0.012 : 0)
      },
    }
  },

  // October: the post-match press conference
  defeat({ scene, cam }) {
    stage(scene, { sky: 0x1a1430, fog: [8, 24], key: 0xdfe8ff, keyI: 2.6, rim: 0xff5f8a, rimI: 1.8, fill: 0x8f8fd0 })
    add(scene, plane(30, 12, lambert(0x0e0b1a)), 0, 0, 0).rotation.x = -Math.PI / 2
    add(scene, plane(9, 3.6, new THREE.MeshBasicMaterial({
      map: canvasTex(256, 96, (g, w, h) => {
        g.fillStyle = '#1a1840'
        g.fillRect(0, 0, w, h)
        g.fillStyle = '#2e2a78'
        for (let x = -h; x < w; x += 36) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.lineTo(x + h + 18, 0); g.lineTo(x + 18, h); g.fill() }
        g.fillStyle = 'rgba(255,255,255,.22)'
        g.font = 'bold 18px system-ui'
        for (let i = 0; i < 4; i++) g.fillText('POST-MATCH', 10 + i * 66, 28 + (i % 2) * 40)
      }),
    })), 0, 1.9, -2.3)
    // measured on Sitting_Idle / Sitting_Talking (root z -1): seat underside 0.247, hips z -1.176, knees top 0.34 at z -0.94, hands in the lap 0.36.
    // So: seat top 0.245 with its front edge 0.01 behind the root (the calves hang just in front of it), a table top at 0.405 that clears the knees,
    // and a panel front set back from them.
    add(scene, box(3.8, 0.38, 0.7, toon(0xdfe3f2)), 0, 0.19, 0)
    add(scene, box(3.9, 0.05, 1.15, toon(0x2b2f56)), 0, 0.405, -0.35)
    const chair = (x: number) => { add(scene, box(0.5, 0.06, 0.36, toon(0x2a2d3c)), x, 0.215, -1.19); add(scene, box(0.5, 0.55, 0.06, toon(0x2a2d3c)), x, 0.5, -1.4) }
    chair(0); chair(-1.3); chair(1.3)
    const star = actor(RED)
    star.root.position.set(0, 0, -1.0)
    scene.add(star.root)
    const coach = actor({ shirt: 0x394263, shorts: 0x20263d, socks: 0x20263d, skin: SKINS[1], hair: 0xcccccc })
    coach.root.position.set(1.3, 0, -1.0)
    scene.add(coach.root)
    // microphones with foam covers and a red recording light
    const mics: THREE.Group[] = []
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Group()
      add(m, cyl(0.012, 0.012, 0.28, toon(0x2a2d3c), 6), 0, 0.14)
      add(m, sph(0.045, toon([0x222222, 0x2563eb, 0xd9473f, 0xf2d230][i]), 8, 6), 0, 0.3)
      add(scene, m, -0.9 + i * 0.6, 0.43, -0.2 - (i % 2) * 0.15)
      mics.push(m)
    }
    const led = add(scene, glowSprite(0xff2d2d, 0.35), -2.2, 1.7, 1.9)
    add(scene, sph(0.05, glowMat(0xff2d2d), 8, 6), -2.2, 1.7, 1.9)
    // photographers in the dark foreground
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), toon(0x07060d), 12)
    const dm = new THREE.Object3D()
    for (let i = 0; i < 12; i++) { dm.position.set((i < 6 ? -3.4 + i * 0.3 : 1.9 + (i - 6) * 0.3), 0.9 + (i % 3) * 0.1, 2.2 + (i % 2) * 0.4); dm.scale.set(1, 1, 1); dm.updateMatrix(); heads.setMatrixAt(i, dm.matrix) }
    scene.add(heads)
    const shoulders = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.7, 0.3), toon(0x07060d), 12)
    for (let i = 0; i < 12; i++) { dm.position.set((i < 6 ? -3.4 + i * 0.3 : 1.9 + (i - 6) * 0.3), 0.4 + (i % 3) * 0.1, 2.2 + (i % 2) * 0.4); dm.updateMatrix(); shoulders.setMatrixAt(i, dm.matrix) }
    scene.add(shoulders)
    const flashes = Array.from({ length: 6 }, (_, i) => add(scene, glowSprite(0xffffff, 1.2, 1), (i < 3 ? -3.2 + i * 0.5 : 1.9 + (i - 3) * 0.5), 1.1 + (i % 2) * 0.2, 2.0))
    const flash = new THREE.PointLight(0xffffff, 0, 9)
    flash.position.set(0, 2, 2.4)
    scene.add(flash)
    const LOOP = 8
    return {
      update(t) {
        const k = t % LOOP
        const sink = seg(k, 2.8, 4.2) * (1 - seg(k, 6.4, 7.6))
        sitting(star, t)
        rot(star, 'head', 'x', sink * 0.5)
        rot(star, 'spine.002', 'x', sink * 0.2)
        rot(star, 'upper_arm.L', 'x', -sink * 1.6)
        rot(star, 'forearm.L', 'x', -sink * 1.9)
        talking(coach, t)
        mics.forEach((m, i) => (m.rotation.z = Math.sin(t * 1.4 + i) * 0.03))
        led.visible = Math.sin(t * 5) > 0
        const burst = k > 3.0 && k < 4.4 ? 1 : 0.25
        flashes.forEach((f, i) => f.scale.setScalar(Math.pow(Math.max(0, Math.sin(t * (burst > 0.5 ? 9 : 2.2) + i * 1.9)), 24) * 1.6))
        flash.intensity = Math.pow(Math.max(0, Math.sin(t * (burst > 0.5 ? 9 : 2.2))), 24) * 55
        cameraWork(cam, LOOP, [{ at: 0, from: [0.5, 1.6, 2.4], to: [0.1, 1.45, 1.7], look: [0, 0.75, -1], lookTo: [0, 0.75, -1] }, { at: 4.4, from: [-0.9, 1.4, 1.9], to: [-0.5, 1.3, 1.5], look: [0, 0.8, -1] }], t)
      },
    }
  },

  // November: the goal, the flag, the line
  offside({ scene, cam }) {
    stage(scene, { clouds: true, sky: 0x1a1030, fog: [9, 28] })
    const crowd = arena(scene, [0xdfe3f0, 0xd9473f, 0x2f6df0, 0xf2d230])
    const g = goal(scene, 0, GOAL_Z)
    const line = add(scene, plane(15, 0.14, new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, depthWrite: false })), 0, 0.03, -0.5)
    line.rotation.x = -Math.PI / 2
    const shade = add(scene, plane(15, 2.4, new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.1, depthWrite: false })), 0, 0.025, -1.7)
    shade.rotation.x = -Math.PI / 2
    const defs = [-3.2, -1.2, 1.6, 3.2].map((x, i) => {
      const d = actor({ ...BLUE, skin: SKINS[i % 4] })
      d.root.position.set(x, 0, -0.5)
      d.root.rotation.y = 0
      scene.add(d.root)
      return d
    })
    const keeper = actor(KEEPER)
    keeper.root.position.set(0, 0, GOAL_Z + 0.35)
    scene.add(keeper.root)
    const att = actor(RED), mate = actor(RED), ar = actor({ ...REF, shirt: 0xf2d230 })
    att.root.rotation.y = Math.PI
    scene.add(att.root, mate.root, ar.root)
    mate.root.position.set(-1.6, 0, 3.4)
    mate.root.rotation.y = Math.PI
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.26, 10, 1), new THREE.MeshBasicMaterial({ color: 0xffd400, side: THREE.DoubleSide }))
    const flag2 = add(flag, plane(0.17, 0.26, new THREE.MeshBasicMaterial({ color: 0xd9262c, side: THREE.DoubleSide })), 0.085, 0, 0.002)
    void flag2
    const fa = attach(ar, 'hand.R', flag)
    flag.position.set(0.17 * fa.unit, 0.1 * fa.unit, 0)
    flag.rotation.z = -Math.PI / 2
    const fBase = (flag.geometry.attributes.position as THREE.BufferAttribute).array.slice()
    const bl = ball(0.1)
    scene.add(bl)
    const confetti = sprinkle(scene, 70, [0xffd400, 0xd9473f, 0xffffff], 0.07, 8)
    const ring = add(scene, new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 6, 32), glowMat(0x4be38b)), 0.4, 0.04, -0.5)
    ring.rotation.x = Math.PI / 2
    ring.visible = false
    const LOOP = 8.5
    return {
      update(t) {
        const k = t % LOOP
        // the pass, the run, the shot
        const pass = seg(k, 0.8, 1.7)
        const run0 = seg(k, 0.9, 2.5)
        mate.root.position.set(-1.6, 0, 3.4)
        idle(mate, t)
        kick(mate, clamp01((k - 0.3) / 1.0))
        att.root.position.set(0.4, 0, lerp(-0.45, -2.3, run0))
        if (k < 2.5) sprint(att, k)
        else {
          idle(att, t)
          kick(att, clamp01((k - 2.5) / 0.9))
        }
        const shot = seg(k, 3.05, 3.45)
        bl.position.set(lerp(-1.4, 0.45, pass), 0.1 + Math.sin(pass * Math.PI) * 0.12, lerp(3.1, -1.9, pass))
        if (k > 2.55) bl.position.set(lerp(0.45, 1.1, shot), 0.1 + shot * 0.5, lerp(-2.3, -4.1, shot))
        bl.rotation.x = -t * 10
        if (k > 3.45) bl.position.set(1.1, Math.max(0.1, 0.6 - (k - 3.45) * 1.2), -4.1 + (k - 3.45) * 0.2)
        g.ripple(k - 3.4)
        keeper.root.position.x = lerp(0, -0.7, seg(k, 3.1, 3.4))
        keeper.root.rotation.z = -seg(k, 3.1, 3.5) * 0.9
        if (k < 3.1) idle(keeper, t)
        else keeper.at('Jump_Loop', 1.0)
        // the defenders hold the line, then raise their arms
        defs.forEach((d, i) => {
          idle(d, t + i)
          const apps = seg(k, 3.5, 3.9)
          rot(d, 'upper_arm.L', 'x', -apps * 2.8 * (i % 2))
          rot(d, 'upper_arm.R', 'x', -apps * 2.8)
        })
        // assistant referee tracks the line, then the flag goes up
        const tr = seg(k, 0, 1.2)
        ar.root.position.set(7.2, 0, lerp(2.6, -0.5, tr))
        ar.root.rotation.y = -Math.PI / 2
        if (k < 1.2) jog(ar, k)
        else idle(ar, t)
        const up = seg(k, 3.7, 4.1) * (1 - seg(k, 6.8, 7.4))
        rot(ar, 'upper_arm.R', 'x', -up * 3.0)
        const p = flag.geometry.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(t * 14 - fBase[i * 3] * 12) * 0.045 * (fBase[i * 3] + 0.17) * 3)
        p.needsUpdate = true
        // the replay line freezes and turns green: level means onside
        const level = seg(k, 5.2, 5.5) * (1 - seg(k, 8, 8.4))
        ;(line.material as THREE.MeshBasicMaterial).color.setHex(level > 0.5 ? 0x4be38b : 0xffe066)
        ;(shade.material as THREE.MeshBasicMaterial).color.setHex(level > 0.5 ? 0x4be38b : 0xffe066)
        ring.visible = level > 0.5
        ring.scale.setScalar(1 + ((t * 1.2) % 1) * 0.5)
        confetti.update(k - 7.4, [0, 2.2, -1], 2.2, 4, 2, 4)
        crowd(t, k > 3.5 ? 1 : 0.3)
        cameraWork(cam, LOOP, [
          { at: 0, from: [-4.6, 1.5, 4.6], to: [-3.4, 1.4, 3.6], look: [0, 0.5, 0.5], lookTo: [0.4, 0.5, -1.5] },
          { at: 3.5, from: [5.4, 1.2, 2.0], to: [6, 1.3, 0.9], look: [7.2, 0.8, -0.3] },
          { at: 5.1, from: [-1.5, 1.0, 1.9], to: [-0.4, 0.85, 1.4], look: [0.4, 0.2, -0.5] },
          { at: 7.4, from: [0, 2.3, 5.2], to: [0, 2.0, 4.4], look: [0, 0.8, -1] },
        ], t, k > 3.5 && k < 3.9 ? 0.01 : 0)
      },
    }
  },

  // December: the contract
  offer({ scene, cam, renderer }) {
    stage(scene, { sky: 0x0a0d1d, fog: [7, 20], key: 0xffe2b0, keyI: 1.4, rim: 0x6f8cff, rimI: 1.2 })
    envMap({ scene, renderer })
    add(scene, plane(30, 16, lambert(0x1a1626)), 0, 0, 0).rotation.x = -Math.PI / 2
    const city = add(scene, plane(18, 7, new THREE.MeshBasicMaterial({
      map: canvasTex(256, 100, (g, w, h) => {
        const sk = g.createLinearGradient(0, 0, 0, h)
        sk.addColorStop(0, '#0c1233'); sk.addColorStop(1, '#3a2a5a')
        g.fillStyle = sk; g.fillRect(0, 0, w, h)
        g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(210, 24, 9, 0, 7); g.fill()
        let s = 5
        const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
        for (let x = 0; x < w; x += 18) {
          const bh = 25 + r() * 50
          g.fillStyle = '#0b0e22'; g.fillRect(x, h - bh, 17, bh)
          for (let y = h - bh + 4; y < h - 3; y += 6) for (let xx = x + 2; xx < x + 15; xx += 5) if (r() > 0.55) { g.fillStyle = r() > 0.5 ? '#ffd27a' : '#9fc4ff'; g.fillRect(xx, y, 2, 3) }
        }
      }),
    })), 0, 3.3, -4.5)
    void city
    // measured (Sitting_Talking, root y 0): seat underside 0.247, knees top 0.34 at z root+0.06, hands 0.45 to 0.6. A table top at 0.415 sits
    // at elbow height, so the seated pair show from the chest up; the near edge (z -0.95) stays behind the knees (z -1.09).
    const TY = 0.415
    add(scene, box(3.4, 0.05, 1.5, toon(0x5a3b22)), 0, TY - 0.025, -0.2)
    for (const x of [-1.5, 1.5]) for (const z of [-0.8, 0.4]) add(scene, box(0.1, TY - 0.05, 0.1, toon(0x2a1a10)), x, (TY - 0.05) / 2, z)
    const agent = actor({ shirt: 0x40485f, shorts: 0x2b3147, socks: 0x2b3147, skin: SKINS[1], hair: 0x111111 })
    const boss = actor({ shirt: 0x7a2f46, shorts: 0x3a1b28, socks: 0x3a1b28, skin: SKINS[0], hair: 0xaaaaaa })
    agent.root.position.set(-0.9, 0, -1.2); boss.root.position.set(0.9, 0, -1.2)
    for (const p of [agent, boss]) scene.add(p.root)
    // seats stop 0.01 behind the root so the hanging calves clear the front edge
    add(scene, box(0.5, 0.05, 0.265, toon(0x222638)), -0.9, 0.22, -1.3425)
    add(scene, box(0.5, 0.05, 0.265, toon(0x222638)), 0.9, 0.22, -1.3425)
    for (const x of [-0.9, 0.9]) add(scene, box(0.5, 0.5, 0.05, toon(0x222638)), x, 0.5, -1.5)
    // the folder: the cover swings open and gold light rises
    const folder = new THREE.Group()
    add(folder, box(1.0, 0.04, 0.72, toon(0x23284a)), 0, 0.02)
    const sheet = add(folder, box(0.9, 0.012, 0.64, glowMat(0xfff4cf)), 0, 0.05)
    const cover = new THREE.Group()
    add(cover, box(1.0, 0.04, 0.72, toon(0x2f3768)), 0, 0, 0.36)
    add(cover, sph(0.06, toon(0xf3c640), 8, 6), 0, 0.03, 0.4)
    add(folder, cover, 0, 0.06, -0.36)
    add(scene, folder, 0, TY, -0.05)
    const light = glowSprite(0xffd27a, 2.6, 0)
    add(scene, light, 0, 0.85, -0.2)
    const gold = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 1, roughness: 0.25 })
    const coins: THREE.Mesh[] = []
    for (let s = 0; s < 4; s++) for (let i = 0; i < 6 + s; i++) coins.push(add(scene, new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 14), gold), 1.15 + (s % 2) * 0.25, TY + 0.015 + i * 0.032, 0.15 - (s >> 1) * 0.3))
    const lamp = add(scene, cyl(0.2, 0.3, 0.4, toon(0x1f2b3f), 10), -1.3, TY + 1.0, 0.2)
    add(scene, cyl(0.015, 0.015, 1.0, toon(0x1f2b3f), 6), -1.3, TY + 0.5, 0.2)
    add(lamp, glowSprite(0xffe2a8, 1.6, 0.9), 0, -0.3, 0)
    const warm = new THREE.PointLight(0xffd9a0, 18, 7)
    warm.position.set(-1.2, 1.1, 0.3)
    scene.add(warm)
    const sparks = sprinkle(scene, 50, [0xffd27a, 0xfff2c0], 0.05, 4)
    const LOOP = 8
    return {
      update(t) {
        const k = t % LOOP
        const open = seg(k, 2.6, 3.6) * (1 - seg(k, 6.6, 7.6))
        cover.rotation.x = -open * 2.8
        sheet.position.y = 0.05 + open * 0.16
        sheet.rotation.y = open * 0.2
        ;(light.material as THREE.SpriteMaterial).opacity = open
        sparks.update(k - 3.0, [0, 0.55, -0.05], 0.6, -0.8, 3.2, 0.4)
        coins.forEach((c, i) => (c.rotation.y = i * 0.7 + open * 1.2))
        talking(agent, t); talking(boss, t + 1)
        rot(agent, 'head', 'y', 0.25); rot(boss, 'head', 'y', -0.25)
        cameraWork(cam, LOOP, [{ at: 0, from: [-1.4, 2.4, 3.4], to: [0, 2.1, 2.7], look: [0, 0.9, -0.5] }, { at: 2.4, from: [0, 2.1, 2.7], to: [0.1, 1.8, 2.0], look: [0, 0.9, -0.3] }, { at: 5.2, from: [1.6, 1.5, 2.8], to: [0.9, 1.7, 3.6], look: [0, 0.95, 0] }], t)
      },
    }
  },

  // January: the medical room
  ankle({ scene, cam }) {
    stage(scene, { sky: 0x0f2530, fog: [8, 22], key: 0xeafcff, keyI: 2.1, rim: 0x59e0c0, rimI: 1.2, fill: 0xbfe9ff })
    add(scene, plane(20, 12, lambert(0x2b4a52)), 0, 0, 0).rotation.x = -Math.PI / 2
    add(scene, plane(20, 6, lambert(0xcfe6ea)), 0, 3, -2.6)
    for (let i = 0; i < 6; i++) {
      add(scene, box(0.7, 2.4, 0.5, toon(0x3b5f6b)), -4 + i * 0.75, 1.2, -2.3)
      add(scene, box(0.05, 0.4, 0.04, toon(0xcdd9de)), -3.8 + i * 0.75, 1.3, -2.03)
    }
    const cross = new THREE.Group()
    add(cross, box(0.34, 1.0, 0.1, glowMat(0xff3b3b)))
    add(cross, box(1.0, 0.34, 0.1, glowMat(0xff3b3b)))
    add(scene, cross, 2.4, 2.1, -2.4)
    const halo = add(scene, glowSprite(0xff3b3b, 2.8, 0.6), 2.4, 2.1, -2.3)
    // measured (Sitting_Idle, root y 0.06): seat underside 0.307, the straightened right leg lies at 0.3 to 0.34 from the knee (x -0.34) to the foot (x -0.12).
    // So the bed top is 0.305: the thighs and the outstretched leg rest on it, the left foot dangles.
    add(scene, box(2.2, 0.1, 0.56, toon(0x8fb0b8)), 0, 0.255, 0)
    for (const x of [-0.95, 0.95]) add(scene, box(0.1, 0.205, 0.44, toon(0x7a9aa4)), x, 0.1025)
    add(scene, box(0.45, 0.28, 0.4, toon(0x4a7f8e)), 1.55, 0.14, 0)
    const pl = actor(RED)
    pl.root.position.set(-0.4, 0.06, 0.08)
    pl.root.rotation.y = Math.PI / 2
    scene.add(pl.root)
    // a bandage and an ice pack around the ankle
    pl.at('Sitting_Idle_Loop', 0)
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.12, 10), toon(0xf4f4ff))
    const ba = attach(pl, 'shin.R', band)
    const shinLen = pl.bone('foot.R').position.length()
    band.position.y = shinLen * 0.8
    const ice = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.1), toon(0x6ab8ff))
    attach(pl, 'shin.R', ice)
    ice.position.set(0.06 * ba.unit, shinLen * 0.8, 0)
    const doc = actor({ shirt: 0xffffff, shorts: 0x2a6a78, socks: 0x2a6a78, skin: SKINS[3], hair: 0x111111 })
    doc.root.position.set(-0.07, 0, 0.54) // Fixing_Kneeling: hands about 0.2 in front of the root at y 0.2, so they reach the ankle across the bed edge (z 0.28)
    doc.root.rotation.y = Math.PI
    scene.add(doc.root)
    const ring = add(scene, new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 32), glowMat(0xff5a5a)), -0.12, 0.32, 0.18)
    const LOOP = 6.5
    return {
      update(t) {
        const k = t % LOOP
        const pain = seg(k, 2.4, 2.8) * (1 - seg(k, 4.4, 5.4))
        cross.rotation.y = Math.sin(t * 0.8) * 0.4
        const pulse = 1 + Math.sin(t * 4) * 0.05 + pain * 0.4
        cross.scale.setScalar(pulse)
        halo.scale.setScalar(2.8 + Math.sin(t * 4) * 0.2 + pain * 1.2)
        ring.visible = k > 2.4 && k < 3.9
        ring.scale.setScalar(0.25 + (k - 2.4) * 0.45)
        ;(ring.material as THREE.MeshBasicMaterial).color.setHex(0xff5a5a)
        ring.rotation.set(0, Math.PI / 2, 0)
        sitting(pl, t)
        rot(pl, 'shin.R', 'x', -1.62) // both legs stretched out on the bed, raised a little so the heels clear it (measured: -1.4 sinks the foot 4 cm in;
        rot(pl, 'shin.L', 'x', -1.62) // a hanging shin would pass straight through the mattress)
        rot(pl, 'head', 'x', pain * 0.5)
        rot(pl, 'head', 'z', pain * Math.sin(t * 30) * 0.06)
        rot(pl, 'spine.002', 'x', pain * 0.3)
        doc.at('Fixing_Kneeling', t)
        cameraWork(cam, LOOP, [{ at: 0, from: [-2.6, 2.1, 3.4], to: [-1.3, 1.8, 2.8], look: [0.3, 0.55, 0], lookTo: [0.5, 0.5, 0] }, { at: 2.2, from: [1.8, 0.9, 1.9], to: [1.5, 0.85, 1.5], look: [0.7, 0.5, 0] }, { at: 4.6, from: [-0.5, 1.7, 3.4], to: [0.8, 1.5, 3.7], look: [0.6, 0.9, -0.5] }], t)
      },
    }
  },

  // February: the derby penalty
  derby({ scene, cam }) {
    stage(scene, { clouds: true, sky: 0x1c0f12, fog: [9, 28], key: 0xffe9d0 })
    const crowd = arena(scene, [0xd9473f, 0xd9473f, 0x2f6df0, 0xffffff, 0x2f6df0])
    const g = goal(scene, 0, GOAL_Z)
    const keeper = actor(KEEPER)
    keeper.root.position.set(0, 0, GOAL_Z + 0.35)
    scene.add(keeper.root)
    const taker = actor(RED)
    taker.root.rotation.y = Math.PI
    scene.add(taker.root)
    const bl = ball(0.1)
    scene.add(bl)
    const spark = sprinkle(scene, 90, [0xd9473f, 0x2f6df0, 0xffffff, 0xf2d230], 0.08, 11)
    const LOOP = 7.2
    return {
      update(t) {
        const { s } = slowmo(t, LOOP, 2.0, 3.1, 2.6)
        const k = s
        const spot = -1.2
        const RUN = seg(k, 0.4, 1.9)
        taker.root.position.set(lerp(-0.9, -0.35, RUN), 0, lerp(1.2, spot + 0.55, RUN))
        taker.root.rotation.y = Math.PI // the celebration turns him round; face the goal again when the loop restarts
        let celebrate = 0
        if (k < 1.9) jog(taker, k)
        else if (k < 2.75) {
          idle(taker, k)
          kick(taker, clamp01((k - 1.9) / 0.85) * 0.8 + 0.15)
        } else {
          celebrate = seg(k, 2.75, 3.4)
          taker.root.position.set(lerp(-0.35, -1.2, celebrate), 0, lerp(spot + 0.55, 2.6, seg(k, 2.9, 4.6)))
          taker.root.rotation.y = lerp(Math.PI, 0.3, celebrate)
          taker.at('Dance_Loop', k * 1.4)
          armsUp(taker, 1)
          taker.root.position.y = Math.abs(Math.sin(k * 7)) * 0.12
        }
        const shot = seg(k, 2.35, 2.85)
        bl.position.set(lerp(0, 1.25, shot), 0.1 + Math.sin(shot * Math.PI) * 0.55 + shot * 0.4, lerp(spot, GOAL_Z - 0.35, shot))
        if (k > 2.85) bl.position.set(1.25, Math.max(0.1, 0.95 - (k - 2.85) * 0.9), GOAL_Z - 0.35 - (k - 2.85) * 0.1)
        bl.rotation.set(-k * 12, 0, k * 3)
        if (k < 2.35) bl.position.set(0, 0.1, spot)
        const dive = seg(k, 2.4, 3.0)
        // a short leap, then he lands on his side (lowest vertex measured 0.066 below the root at this tilt)
        keeper.root.position.set(-dive * 1.5, dive * 0.07 + Math.sin(seg(k, 2.4, 3.4) * Math.PI) * 0.2, GOAL_Z + 0.35)
        keeper.root.rotation.z = -dive * 1.3
        if (k < 2.4) idle(keeper, k)
        else {
          keeper.at('Jump_Loop', 1.0)
          armsUp(keeper, 0.9)
        }
        g.ripple(k - 2.85)
        const cheerNow = k > 2.85
        crowd(t, cheerNow ? 1.3 : 0.55)
        spark.update(k - 2.9, [0, 3.2, -5.2], 2.2, 5, 3, 5)
        cameraWork(cam, LOOP, [
          { at: 0, from: [0.9, 1.3, 3.6], to: [0.4, 1.0, 2.3], look: [0, 0.6, -2.6] },
          { at: 2.1, from: [-3.2, 0.7, -4.9], to: [-2.1, 0.9, -4.5], look: [0.9, 0.9, -3.4] },
          { at: 3.2, from: [-0.4, 0.8, -0.1], to: [-0.2, 1.1, 1.0], look: [-0.3, 1.1, 2.3] },
        ], k, k > 2.8 && k < 3.2 ? 0.012 : 0)
      },
    }
  },

  // March: the late-night post
  post({ scene, cam, renderer }) {
    stage(scene, { sky: 0x14123a, fog: [6, 18], key: 0xc6d0ff, keyI: 3.0, rim: 0xff6aa6, rimI: 2.0, fill: 0xa8b0f0 })
    envMap({ scene, renderer })
    add(scene, plane(24, 12, lambert(0x1c1830)), 0, 0, 0).rotation.x = -Math.PI / 2
    add(scene, plane(20, 6, lambert(0x171533)), 0, 3, -2.2)
    // window with a night skyline
    const win = add(scene, plane(3.0, 1.9, new THREE.MeshBasicMaterial({
      map: canvasTex(160, 100, (g, w, h) => {
        g.fillStyle = '#0d1030'; g.fillRect(0, 0, w, h)
        g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(120, 22, 9, 0, 7); g.fill()
        let s = 9
        const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
        for (let x = 0; x < w; x += 12) { const bh = 18 + r() * 40; g.fillStyle = '#080a20'; g.fillRect(x, h - bh, 11, bh); for (let y = h - bh + 3; y < h - 2; y += 5) if (r() > 0.6) { g.fillStyle = '#ffd27a'; g.fillRect(x + 2 + (r() > 0.5 ? 4 : 0), y, 2, 2) } }
      }),
    })), 1.8, 1.8, -2.15)
    for (const [w, h, x, y] of [[3.2, 0.1, 0, 0.95], [3.2, 0.1, 0, -0.95], [0.1, 2.0, -1.55, 0], [0.1, 2.0, 1.55, 0], [0.06, 1.9, 0, 0]]) add(win, box(w, h, 0.06, toon(0x2d2a58)), x, y, 0.02)
    // measured (Sitting_Idle, root (-0.4, 0, -0.05), yaw 0.5): seat underside 0.238 (0.22 in the typing sway), hips z -0.205, knees z +0.035.
    // So the cushion top is 0.24 and the seat is 0.55 deep (z -0.65 to -0.1): the feet (z -0.03 to 0.06) stay clear of the front face, the knees overhang, the back rest stands behind the hips.
    add(scene, box(2.6, 0.17, 0.55, toon(0x5a4a96)), -0.2, 0.085, -0.375)
    add(scene, box(2.4, 0.07, 0.5, toon(0x6e5db0)), -0.2, 0.205, -0.375)
    add(scene, box(2.6, 0.7, 0.25, toon(0x30265a)), -0.2, 0.5, -0.78)
    for (const x of [-1.4, 1.0]) add(scene, box(0.2, 0.4, 0.6, toon(0x30265a)), x, 0.2, -0.4)
    const me = actor({ shirt: 0x33384f, shorts: 0x23273a, socks: 0x23273a, skin: SKINS[1], hair: 0x2a1c14 })
    me.root.position.set(-0.4, 0, -0.05)
    me.root.rotation.y = 0.5
    scene.add(me.root)
    me.at('Sitting_Idle_Loop', 0)
    // the phone, held up near the face
    const phone = new THREE.Group()
    add(phone, box(0.1, 0.19, 0.012, toon(0x0b0c16)))
    const screen = add(phone, plane(0.088, 0.17, new THREE.MeshBasicMaterial({
      map: canvasTex(64, 128, (g, w, h) => {
        g.fillStyle = '#16204a'; g.fillRect(0, 0, w, h)
        g.fillStyle = '#2f4bd0'; g.fillRect(0, 0, w, 14)
        const bub = (y: number, mine: boolean, bw: number) => { g.fillStyle = mine ? '#4b7bff' : '#2c3566'; g.fillRect(mine ? w - bw - 4 : 4, y, bw, 12) }
        bub(20, false, 36); bub(36, true, 40); bub(52, false, 30); bub(68, true, 44); bub(84, false, 38); bub(100, true, 28)
      }),
    })), 0, 0, 0.007)
    void screen
    const pa = attach(me, 'hand.R', phone)
    phone.position.set(0, 0.08 * pa.unit, 0.04 * pa.unit)
    phone.rotation.set(0, Math.PI, 0)
    const screenLight = new THREE.PointLight(0x7a96ff, 4, 3)
    screenLight.position.set(0, 0.85, 0.4)
    scene.add(screenLight)
    // reaction bubbles
    const kinds = [0, 1, 2, 3].map((i) => canvasTex(64, 64, (g) => {
      g.fillStyle = ['#ff4d6d', '#ffc83d', '#ff7a3d', '#4b7bff'][i]
      g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill()
      g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 4
      g.font = 'bold 28px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.fillText(['♥', '😂', '!', '+99'][i], 32, 34)
    }))
    const bubbles = kinds.flatMap((tx, i) => Array.from({ length: 3 }, (_, j) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }))
      s.userData = { i: i * 3 + j }
      scene.add(s)
      return s
    }))
    const post = new THREE.Sprite(new THREE.SpriteMaterial({ map: kinds[3], transparent: true }))
    scene.add(post)
    const LOOP = 8
    return {
      update(t) {
        const k = t % LOOP
        const sendT = seg(k, 2.6, 3.6)
        const typing = 1 - seg(k, 2.4, 2.6)
        sitting(me, t)
        rot(me, 'upper_arm.R', 'x', -1.0)
        rot(me, 'forearm.R', 'x', -1.7)
        rot(me, 'head', 'x', 0.3 + Math.sin(t * 2) * 0.015)
        rot(me, 'forearm.L', 'x', -0.6 + Math.sin(t * 9) * 0.1 * typing)
        // the sent bubble flies out of the window
        post.visible = k > 2.6 && k < 4.4
        post.position.set(lerp(-0.35, 1.8, sendT), lerp(0.9, 1.9, sendT) + Math.sin(sendT * Math.PI) * 0.3, lerp(0.2, -2, sendT))
        post.scale.setScalar(0.35 * (1 - sendT * 0.3))
        const flood = seg(k, 3.6, 4.6)
        bubbles.forEach((b) => {
          const i = b.userData.i as number
          const u = ((k - 3.6) * 0.45 + i * 0.13) % 1.5
          const live = k > 3.6 && k < 7.4 && u >= 0
          b.visible = live
          b.position.set(-0.3 + Math.sin(i * 2.3) * 1.1 + Math.sin(t * 2 + i) * 0.08, 0.7 + u * 1.5, 0.3 + Math.cos(i * 1.7) * 0.5)
          b.scale.setScalar(0.28 * flood * (1 - u * 0.2))
          ;(b.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - u * 0.7)
        })
        screenLight.intensity = 3.5 + Math.sin(t * 3) * 0.5 + flood * 3
        cameraWork(cam, LOOP, [{ at: 0, from: [1.3, 0.85, 1.8], to: [0.8, 0.8, 1.3], look: [-0.4, 0.5, -0.1] }, { at: 3.3, from: [-0.1, 0.9, 1.5], to: [-0.5, 0.9, 1.7], look: [-0.4, 0.6, -0.1], lookTo: [-0.3, 0.62, -0.3] }], t)
      },
    }
  },

  // April: the captain walks out
  armband({ scene, cam }) {
    stage(scene, { clouds: true, sky: 0x0a0e1a, fog: [8, 26], key: 0xfff0d0, keyI: 1.4, rim: 0xffd27a, rimI: 2.2 })
    add(scene, plane(5, 16, lambert(0x2a2f45)), 0, 0, -1).rotation.x = -Math.PI / 2
    for (const s of [-1, 1]) {
      add(scene, box(0.2, 3, 12, lambert(0x1a1f33)), s * 2.2, 1.5, -1)
      add(scene, box(0.06, 0.06, 12, glowMat(0xcfe0ff)), s * 2.05, 2.6, -1)
    }
    add(scene, box(4.6, 0.2, 12, lambert(0x151a2b)), 0, 3, -1)
    add(scene, box(0.06, 0.06, 12, glowMat(0xcfe0ff)), 0, 2.88, -1)
    // the bright pitch at the end of the tunnel
    add(scene, plane(4.2, 2.8, glowMat(0xc9b78a)), 0, 1.4, -7.2)
    add(scene, glowSprite(0xfff1c8, 7, 0.45), 0, 1.5, -7.0)
    const mouth = add(scene, raySprite(0xfff1c8, 9, 0.3), 0, 1.5, -6.9)
    add(scene, plane(60, 40, lambert(0x2e9a4a)), 0, -0.02, -28).rotation.x = -Math.PI / 2
    const far = stands(scene, { x: 0, z: -15, w: 24, rows: 6, colors: [0xdfe3f0, 0xd9473f, 0x2f6df0], seed: 5, flashes: 24 })
    const lamp = new THREE.PointLight(0xffe2b0, 4, 9)
    lamp.position.set(0, 2.5, -1.5)
    scene.add(lamp)
    const cap = actor(RED)
    cap.root.rotation.y = Math.PI
    scene.add(cap.root)
    cap.at('Walk_Loop', 0)
    const { band, glow: bandGlow } = armbandOn(cap)
    const team = [-0.7, 0.7, -0.7, 0.7].map((x, i) => {
      const p = actor({ ...RED, skin: SKINS[(i + 1) % 4] })
      p.root.position.set(x, 0, 1.2 + (i >> 1) * 1.0)
      p.root.rotation.y = Math.PI
      scene.add(p.root)
      return p
    })
    const rays = [-1, 0, 1].map((x) => add(scene, new THREE.Mesh(new THREE.ConeGeometry(0.9, 6, 12, 1, true).translate(0, -3, 0), new THREE.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), x * 0.6, 1.4, -7).rotateX(-Math.PI / 2))
    void rays
    const LOOP = 7.5
    return {
      update(t) {
        const k = t % LOOP
        const w = seg(k, 0.2, 3.3)
        cap.root.position.set(0, k < 3.3 ? 0.02 : 0, lerp(1.6, -3.3, w)) // Walk_Loop's feet dip 2 cm below the root
        if (k < 3.3) walk(cap, k)
        else idle(cap, t)
        // at the mouth of the tunnel the captain lifts the armband arm
        ;(mouth.material as THREE.SpriteMaterial).rotation = t * 0.12
        const lift = seg(k, 3.5, 4.2) * (1 - seg(k, 6.6, 7.2))
        rot(cap, 'upper_arm.L', 'x', -lift * 1.4)
        rot(cap, 'forearm.L', 'x', -lift * 1.0)
        const pulse = 1 + Math.sin(t * 6) * 0.18 * (0.4 + lift)
        band.scale.setScalar(pulse)
        bandGlow.scale.setScalar(0.4 * pulse * (1 + lift * 2))
        team.forEach((p, i) => { idle(p, t + i); rot(p, 'head', 'y', Math.sin(t * 0.7 + i) * 0.2) })
        far.update(t, k > 3.5 ? 1 : 0.4)
        cameraWork(cam, LOOP, [
          { at: 0, from: [0.9, 1.75, 4.2], to: [0.4, 1.5, 0.9], look: [0, 0.8, -3.6] },
          { at: 3.4, from: [0.5, 0.95, -6.6], to: [0.15, 0.9, -5.6], look: [0, 0.85, -3.3], lookTo: [0, 0.95, -3.3] },
        ], t, 0)
      },
    }
  },

  // May: the trophy
  final({ scene, cam, renderer }) {
    stage(scene, { clouds: true, sky: 0x0a0e22, fog: [10, 30], key: 0xfff0cf, keyI: 1.8, rim: 0x6aa0ff, rimI: 1.6 })
    envMap({ scene, renderer })
    const crowd = (() => {
      const a = stands(scene, { x: 0, z: -7, w: 20, rows: 6, colors: [0xffd7a0, 0xd9473f, 0x2f6df0, 0xffffff, 0xf2d230], seed: 4, flashes: 22 })
      const b = stands(scene, { x: -8, z: 0, w: 14, rows: 5, rotY: Math.PI / 2, colors: [0xffd7a0, 0xd9473f, 0xffffff, 0x2f6df0], seed: 12, flashes: 10 })
      const c = stands(scene, { x: 8, z: 0, w: 14, rows: 5, rotY: -Math.PI / 2, colors: [0xffd7a0, 0xd9473f, 0xffffff, 0x2f6df0], seed: 15, flashes: 10 })
      return (t: number, ex: number) => { a.update(t, ex); b.update(t, ex); c.update(t, ex) }
    })()
    add(scene, plane(60, 40, lambert(0x1f6a33)), 0, -0.02, 0).rotation.x = -Math.PI / 2
    const podium = add(scene, cyl(1.6, 1.7, 0.3, lambert(0x23294a), 32), 0, 0.15, 0)
    add(podium, cyl(1.62, 1.62, 0.02, glowMat(0xf5c542), 32), 0, 0.16)
    add(scene, cyl(0.4, 0.5, 0.5, lambert(0x181c36), 16), 0, 0.55, 0)
    const gold = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 1, roughness: 0.2 })
    const pts = [[0.32, 0], [0.34, 0.06], [0.22, 0.1], [0.12, 0.2], [0.1, 0.55], [0.15, 0.7], [0.26, 0.88], [0.4, 1.12], [0.42, 1.34], [0.36, 1.46], [0.31, 1.44], [0.33, 1.3], [0.28, 1.08], [0.16, 0.9]].map(([x, y]) => new THREE.Vector2(x, y))
    const cup = new THREE.Group()
    add(cup, new THREE.Mesh(new THREE.LatheGeometry(pts, 24), gold))
    add(cup, cyl(0.24, 0.33, 0.12, new THREE.MeshStandardMaterial({ color: 0x1fa968, roughness: 0.4, metalness: 0.2 }), 20), 0, 0.06)
    for (const s of [-1, 1]) { const h = add(cup, new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 6, 14, Math.PI * 1.2), gold), s * 0.42, 1.16, 0); h.rotation.z = s > 0 ? -0.6 : Math.PI + 0.6 }
    add(scene, cup, 0, 0.8, 0)
    const shine = add(scene, glowSprite(0xffe9a8, 1.4, 0.8), 0, 2.15, 0.3)
    const spots = [-2.6, 2.6].map((x) => {
      const sp = new THREE.SpotLight(0xfff0cf, 140, 12, 0.35, 0.6)
      sp.position.set(x, 5, 3)
      sp.target.position.set(0, 1.2, 0)
      scene.add(sp, sp.target)
      return sp
    })
    void spots
    floodlight(scene, -6, -6, [0, 0, 0])
    floodlight(scene, 6, -6, [0, 0, 0])
    const mates = [-1.9, -1.0, 1.0, 1.9].map((x, i) => {
      const p = actor({ ...RED, skin: SKINS[i] })
      p.root.position.set(x, 0, -1.2 - Math.abs(x) * 0.15)
      p.root.rotation.y = x > 0 ? -0.35 : 0.35
      p.root.scale.setScalar(1.05)
      scene.add(p.root)
      return p
    })
    const conf = sprinkle(scene, 320, [0xffd36b, 0xd9473f, 0x2f6df0, 0xffffff, 0x4be38b], 0.1, 21)
    // the reference composition: the captain from behind in the foreground, a big ball, rays and a tactics board
    const hero = actor({ ...RED, hair: 0x3a2416 })
    hero.at('Idle_Loop', 0)
    hero.root.position.set(-1.25, 0, 3.1)
    hero.root.rotation.y = Math.PI + 0.25
    hero.root.scale.setScalar(1.15)
    scene.add(hero.root)
    const arm = armbandOn(hero)
    const bigBall = ball(0.34)
    scene.add(bigBall)
    bigBall.position.set(1.25, 0.34, 3.5)
    const burst = raySprite(0xffd27a, 8, 0.0)
    scene.add(burst)
    burst.position.set(0, 1.9, -0.6)
    const board = tacticsBoard(scene, 2.6)
    board.position.set(3.1, 2.3, -0.8)
    board.rotation.y = -0.45
    const LOOP = 9
    return {
      update(t) {
        const k = t % LOOP
        cup.rotation.y = t * 0.8
        const boom = 0.35 + seg(k, 1.4, 2.2) * 0.65
        ;(burst.material as THREE.SpriteMaterial).opacity = boom * (0.55 + Math.sin(t * 2) * 0.1)
        ;(burst.material as THREE.SpriteMaterial).rotation = t * 0.15
        burst.scale.setScalar(7 + boom * 3)
        board.position.y = 2.3 + Math.sin(t * 1.3) * 0.06
        idle(hero, t)
        rot(hero, 'head', 'x', -0.1)
        rot(hero, 'upper_arm.L', 'x', -seg(k, 2.2, 3.0) * 1.4)
        bigBall.rotation.set(t * 0.2, t * 0.3, 0)
        arm.glow.scale.setScalar(0.4 * (1 + Math.sin(t * 6) * 0.2))
        cup.position.y = 0.8
        shine.scale.setScalar(1.3 + Math.sin(t * 5) * 0.2 + seg(k, 2, 2.4) * (1 - seg(k, 2.4, 4)) * 2)
        const pre = 1 - seg(k, 2, 2.3)
        mates.forEach((p, i) => {
          if (pre > 0.5) {
            idle(p, t + i)
            p.root.position.y = 0
          } else {
            p.at('Dance_Loop', t * 1.4 + i * 0.3)
            armsUp(p, 1)
            p.root.position.y = Math.abs(Math.sin(t * 6 + i)) * 0.18
          }
        })
        conf.update(k - 2.2, [0, 6, 0], 1.4, 4, 5.5, 7)
        crowd(t, k > 2.1 ? 1.2 : 0.4)
        cameraWork(cam, LOOP, [
          { at: 0, from: [-0.9, 0.7, 5.2], to: [-0.5, 0.95, 4.6], look: [0.3, 1.2, 0] },
          { at: 2.2, from: [-0.5, 0.95, 4.6], to: [1.8, 1.5, 5.2], look: [0.3, 1.2, 0], lookTo: [0, 1.5, 0] },
          { at: 6.2, from: [-1.0, 3.4, 5.8], to: [0, 4.2, 6.4], look: [0, 1.0, 0] },
        ], t, k > 2.15 && k < 2.6 ? 0.01 : 0)
      },
    }
  },
}
void lambert
