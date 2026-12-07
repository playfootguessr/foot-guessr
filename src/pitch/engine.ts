import * as THREE from 'three'
import { actor, loadFigure, type Actor } from '../season3d/actors'
import { advance, gait } from './gait'
import { adBoard, clamp01, floodlight, glowSprite, goal, lerp, seg, stage, stands, turf, type Kit, SKINS } from '../season3d/kit'
import {
  GOAL, KICKS, KINDS, PENALTY_SPOT, RANGE, RUNNER_Z, SHOOTERS, STAGGER, WINDUP, aimFor, ballAt, barrage, drillResult, freeKickSpot, heightAt, incomingAt, jump,
  judgeBall, knockDown, lockAt, newRunner, FEEL, outcomeIndex, powerAt, resolveShot, stepRunner, strikeAt, wallFor,
  type Aim, type DodgeResult, type Drill, type DrillResult, type ShotOutcome, type Skill, type Spot,
} from '../lib/pitch'
import { createRng } from '../lib/rng'
import { bloom, dressUp, environment, grass, realBall, shadowLight } from './realism'

/**
 * The playable pitch: a three.js scene driven by the rules in src/lib/pitch.ts. It decides nothing itself: it reads the
 * player's input, asks pitch.ts what happened, and animates it. Characters, goal, crowd and lights come from the season kit.
 */
export type PitchEvent =
  | { type: 'aim'; attempt: number }
  | { type: 'shot'; attempt: number; outcome: ShotOutcome }
  | { type: 'count'; n: number }
  | { type: 'dodge'; n: number; result: DodgeResult }
  | { type: 'done'; result: DrillResult }
export type PitchOpts = { drill: Drill; skill: Skill; seed: string; kit?: Kit; onEvent: (e: PitchEvent) => void; onPower?: (p: number) => void; /** Development stills only: a fixed camera. */ view?: { pos: number[]; look: number[] } }
export type PitchHandle = { shoot: () => void; setCurl: (c: number) => void; /** Analogue: -1 (full left) to 1 (full right), 0 to let go. Speed follows how far the stick is pushed. */ steer: (dir: number) => void; /** Drag: move the target by dx world units. */ nudge: (dx: number) => void; jump: () => void; dispose: () => void }

const HOME: Kit = { shirt: 0xd9473f, shorts: 0xf4f4f4, socks: 0xd9473f, trim: 0xffffff }
const AWAY: Kit = { shirt: 0x2f6df0, shorts: 0x1b2a6b, socks: 0x2f6df0, trim: 0xffffff }
const KEEPER: Kit = { shirt: 0x39c26a, shorts: 0x15171f, socks: 0x15171f, trim: 0x15171f, role: 'keeper', gloves: 0xf3f5f7 }
const CROWD = [0xdfe3f0, 0xd9473f, 0x2f6df0, 0xf2d230]

const armsUp = (a: Actor, k: number) => {
  a.overlay('upper_arm.R', 'x', -2.9 * k)
  a.overlay('upper_arm.L', 'x', -2.9 * k)
}
/**
 * Which keeper clip answers a shot (src/character/clips.ts): a dive to the side the ball goes (his left is +x, he faces
 * the shooter), higher or lower; straight at him, a jump, a smother or a catch.
 */
function keeperClip(planX: number, planY: number) {
  const side = Math.abs(planX) < 0.35 ? 0 : planX > 0 ? 'L' : 'R'
  if (side === 0) return planY > 0.95 ? 'GK_High' : planY < 0.4 ? 'GK_Low' : 'GK_Catch'
  return planY > 0.6 ? `GK_DiveHigh_${side}` : `GK_Dive_${side}`
}
/** When each keeper clip is fully stretched (s), the moment his gloves should meet the ball. */
const KEEPER_AT: Record<string, number> = { GK_High: 0.48, GK_Low: 0.3, GK_Catch: 0.27 }
const keeperAt = (clip: string) => KEEPER_AT[clip] ?? 0.47
/**
 * Where the gloves are at that moment, relative to his feet, measured on the real figure once: the keeper is then placed so
 * his gloves meet a saved ball and miss a goal, never pass through it. `low` is how far he may sink before his body touches the grass.
 */
function measureReach(clip: string) {
  const a = actor({ ...KEEPER, role: 'keeper' })
  a.at(clip, keeperAt(clip))
  a.root.updateMatrixWorld(true)
  const l = a.bone('hand.L').localToWorld(new THREE.Vector3(0, -0.07, 0)), r = a.bone('hand.R').localToWorld(new THREE.Vector3(0, -0.07, 0))
  const box = new THREE.Box3()
  a.root.traverse((o) => o.userData.body && box.expandByObject(o))
  return { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, z: (l.z + r.z) / 2, low: -box.min.y }
}
/** Right-foot kick on top of a standing clip; k in 0..1, contact near 0.55. The arms counterbalance: the left one swings out and forward. */
function kickPose(a: Actor, k: number) {
  const s = seg(k, 0.15, 0.55), f = seg(k, 0.55, 0.9)
  const arm = Math.sin(clamp01(k / 0.75) * Math.PI * 0.5) * (1 - f * 0.5)
  a.overlay('thigh.R', 'x', lerp(0.9, -1.3, s) * (1 - f * 0.4))
  a.overlay('shin.R', 'x', lerp(1.3, 0.1, s))
  a.overlay('spine.002', 'x', lerp(-0.1, 0.2, s))
  a.overlay('upper_arm.L', 'z', 0.9 * arm) // out to the side for balance
  a.overlay('upper_arm.L', 'x', -0.35 * arm) // and a little forward, opposite the kicking leg
  a.overlay('upper_arm.R', 'z', -0.35 * arm)
  a.overlay('upper_arm.R', 'x', 0.3 * arm) // the other arm back
}
const HAIRS = [0x2a1c14, 0x0f0d0c, 0x6b4423, 0xc8a165]
/** A season figure with real materials, shadows and a face. */
function person(k: Kit): Actor {
  const a = actor(k)
  dressUp(a)
  return a
}
const randomRng = () => createRng((Math.random() * 2 ** 32) >>> 0)

export async function createPitch(el: HTMLElement, o: PitchOpts): Promise<PitchHandle> {
  await loadFigure()
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.88
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none'
  el.appendChild(renderer.domElement)
  const scene = new THREE.Scene()
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 80)
  environment(scene, renderer)
  const composer = await bloom(renderer, scene, cam)
  let glow = true
  let slow = 0
  const size = () => {
    const w = el.clientWidth || 360, h = el.clientHeight || 640
    renderer.setSize(w, h, false)
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25))
    composer.setSize(w, h)
    cam.aspect = w / h
    // kicks: wide enough that the whole goal and a margin (4.8 units seen from about 5.8) fit the screen's width, so every corner you can aim at is visible
    cam.fov = o.drill === 'dribble' ? (w / h < 0.8 ? 72 : 50) : Math.min(80, Math.max(48, (2 * Math.atan(0.42 / (w / h)) * 180) / Math.PI))
    cam.updateProjectionMatrix()
  }
  size()
  const ro = new ResizeObserver(size)
  ro.observe(el)

  const game = o.drill === 'dribble' ? dodgeGame(scene, cam, o) : kickGame(scene, cam, renderer.domElement, o)
  let raf = 0
  let prev = performance.now()
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - prev) / 1000)
    prev = now
    if (document.hidden) return
    game.update(dt, now / 1000)
    if (o.view) {
      cam.position.fromArray(o.view.pos)
      cam.lookAt(new THREE.Vector3().fromArray(o.view.look))
    }
    const c0 = performance.now()
    if (glow) composer.render()
    else renderer.render(scene, cam)
    // On a slow device, step down until the game is smooth: first the glow, then the shadows, then the resolution.
    slow = performance.now() - c0 > 22 ? slow + 1 : Math.max(0, slow - 1)
    if (slow > 60) {
      slow = 0
      if (glow) glow = false
      else if (renderer.shadowMap.enabled) {
        renderer.shadowMap.enabled = false
        scene.traverse((x) => ((x as THREE.Mesh).material as THREE.Material | undefined)?.needsUpdate !== undefined && (((x as THREE.Mesh).material as THREE.Material).needsUpdate = true))
      } else if (renderer.getPixelRatio() > 1) {
        renderer.setPixelRatio(1)
        size()
      }
    }
  }
  raf = requestAnimationFrame(frame)
  // held arrow keys: letting go of one while the other is still down keeps running that way
  const held = new Set<string>()
  const steerHeld = () => {
    const last = [...held].pop() // the key pressed most recently wins
    game.steer(last === 'ArrowRight' ? 1 : last === 'ArrowLeft' ? -1 : 0)
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (!e.repeat) {
        held.delete(e.key)
        held.add(e.key)
        steerHeld()
      }
    } else if (e.key === 'ArrowUp' || e.key === ' ' || e.key === 'Enter') {
      if (o.drill === 'dribble') game.jump()
      else game.shoot()
    } else return
    e.preventDefault()
  }
  const keyUp = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      held.delete(e.key)
      steerHeld()
    }
  }
  window.addEventListener('keydown', keys)
  window.addEventListener('keyup', keyUp)
  return {
    shoot: game.shoot,
    setCurl: game.setCurl,
    steer: game.steer,
    nudge: game.nudge,
    jump: game.jump,
    dispose() {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', keys)
      window.removeEventListener('keyup', keyUp)
      game.dispose()
      ro.disconnect()
      scene.traverse((x) => {
        const m = x as THREE.Mesh
        m.geometry?.dispose?.()
        ;(Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((mt) => mt.dispose())
      })
      scene.environment?.dispose()
      composer.dispose()
      renderer.forceContextLoss()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}

type Game = { update: (dt: number, now: number) => void; shoot: () => void; setCurl: (c: number) => void; steer: (d: number) => void; nudge: (dx: number) => void; jump: () => void; dispose: () => void }
const noop = () => {}

/** The stadium around the goal: the same look as the season scenes. */
function arena(scene: THREE.Scene) {
  stage(scene, { clouds: true, sky: 0x0e1c2a, fog: [12, 34] })
  const pitch = turf(scene, true)
  pitch.receiveShadow = true
  grass(pitch.material as THREE.Material)
  const back = stands(scene, { x: 0, z: -6.4, w: 17, rows: 5, colors: CROWD, seed: 3, flashes: 12 })
  const left = stands(scene, { x: -9.4, z: 0, w: 13, rows: 4, rotY: Math.PI / 2, colors: CROWD, seed: 9, flashes: 6 })
  const right = stands(scene, { x: 9.4, z: 0, w: 13, rows: 4, rotY: -Math.PI / 2, colors: CROWD, seed: 5, flashes: 6 })
  const words = ['PLAY', 'GOAL', 'CAREER', 'FANS', 'FOOTBALL GUESSR', 'TEAM']
  adBoard(scene, 16, 0, 0.5, -5.55, words, [0x1f4fa8, 0xc23b3b, 0x26864a, 0x6a3fb5])
  adBoard(scene, 12, -8.2, 0.38, 0, [...words].reverse(), [0x26864a, 0x1f4fa8, 0xc23b3b], Math.PI / 2)
  adBoard(scene, 12, 8.2, 0.38, 0, words, [0xc23b3b, 0x26864a, 0x1f4fa8], -Math.PI / 2)
  floodlight(scene, -9, -8, [0, 0, 1])
  floodlight(scene, 9, -8, [0, 0, 1])
  return (t: number, ex: number) => {
    back.update(t, ex)
    left.update(t, ex * 0.8)
    right.update(t, ex * 0.8)
  }
}

// ----- Penalties and free kicks ----------------------------------------------------------------------------------------

function kickGame(scene: THREE.Scene, cam: THREE.PerspectiveCamera, canvas: HTMLCanvasElement, o: PitchOpts): Game {
  const crowd = arena(scene)
  const net = goal(scene, 0, GOAL.z)
  shadowLight(scene, new THREE.Vector3(0, 0, -0.5))
  const keeper = person({ ...KEEPER, skin: SKINS[1] })
  keeper.hands('open') // gloves open toward the ball
  const reach = new Map<string, ReturnType<typeof measureReach>>()
  const reachOf = (c: string) => reach.get(c) ?? reach.set(c, measureReach(c)).get(c)!
  let kClip = 'GK_Ready'
  let kFrom = 0
  let caught = false
  scene.add(keeper.root)
  const me = person(o.kit ?? HOME)
  me.root.rotation.y = Math.PI
  scene.add(me.root)
  const wall: Actor[] = o.drill === 'freekick' ? [0, 1, 2, 3].map((i) => person({ ...AWAY, role: 'defender', skin: SKINS[i % SKINS.length], hair: HAIRS[i % HAIRS.length] })) : []
  wall.forEach((w) => w.hands('cupped'))
  wall.forEach((w) => scene.add(w.root))
  const bl = realBall(0.1)
  scene.add(bl)
  // The aim: a gold ring on the goal plane, and a few dots showing how the shot leaves the foot.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.16, 28), new THREE.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.95, depthTest: false }))
  ring.renderOrder = 5
  const ringGlow = glowSprite(0xffd400, 0.6, 0.6)
  ring.add(ringGlow)
  scene.add(ring)
  const dots = Array.from({ length: 7 }, () => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }))
    scene.add(d)
    return d
  })

  let n = 0
  let phase: 'aim' | 'runup' | 'flight' | 'after' | 'end' = 'aim'
  let clock = 0
  let powerT0 = 0
  let from: Spot = PENALTY_SPOT
  const aim: Aim = { x: 0, y: 0.6 }
  let curl = 0
  let power = 0
  let shot: ShotOutcome | null = null
  const results: ShotOutcome['result'][] = []
  const vel = new THREE.Vector3()
  let afterT = 0
  let excite = 0
  const runFrom = new THREE.Vector3()

  const setup = () => {
    from = o.drill === 'penalty' ? PENALTY_SPOT : freeKickSpot(`${o.seed}:${Math.floor(Math.random() * 1e6)}`, n)
    bl.position.set(from.x, 0.1, from.z)
    bl.rotation.set(0, 0, 0)
    runFrom.set(from.x - 0.35, 0, from.z + 0.95)
    me.root.position.copy(runFrom)
    me.root.rotation.set(0, Math.PI + Math.atan2(0.35, 0.95) * 0.5, 0)
    keeper.root.position.set(0, 0, GOAL.z + 0.3)
    keeper.root.rotation.set(0, 0, 0)
    const w = wallFor(from)
    const dir = new THREE.Vector2(0 - from.x, GOAL.z - from.z).normalize()
    wall.forEach((a, i) => {
      const off = (i - 1.5) * 0.45
      a.root.position.set(w.x - dir.y * off, 0, w.z + dir.x * off)
      a.root.rotation.set(0, Math.atan2(from.x - w.x, from.z - w.z), 0)
    })
    // the camera sits behind the ball, on the line to the goal
    const back = new THREE.Vector2(from.x - 0, from.z - GOAL.z).normalize()
    cam.position.set(from.x + back.x * 3.4 + 0.35, 1.55, from.z + back.y * 3.4)
    cam.lookAt(from.x * 0.35, 0.45, GOAL.z)
    aim.x = 0
    aim.y = 0.6
    phase = 'aim'
    clock = 0
    powerT0 = performance.now() / 1000
    shot = null
    ring.visible = true
    o.onEvent({ type: 'aim', attempt: n })
  }

  // Dragging anywhere moves the aim on the goal plane.
  const ray = new THREE.Raycaster()
  const goalPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -GOAL.z)
  const hit = new THREE.Vector3()
  const point = (e: PointerEvent) => {
    if (phase !== 'aim') return
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), cam)
    if (!ray.ray.intersectPlane(goalPlane, hit)) return
    aim.x = Math.max(-2.6, Math.min(2.6, hit.x))
    aim.y = Math.max(0.08, Math.min(1.9, hit.y))
  }
  const down = (e: PointerEvent) => {
    canvas.setPointerCapture?.(e.pointerId)
    point(e)
  }
  const move = (e: PointerEvent) => {
    if (e.buttons || e.pointerType === 'touch') point(e)
  }
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)

  const shoot = () => {
    if (phase !== 'aim') return
    power = powerAt(performance.now() / 1000 - powerT0)
    shot = resolveShot({ drill: o.drill as 'penalty' | 'freekick', from, aim: { ...aim }, power, curl }, o.skill, randomRng())
    kClip = keeperClip(shot.keeper.x, shot.keeper.y)
    kFrom = keeper.root.position.x
    caught = shot.result === 'saved' && kClip === 'GK_Catch'
    phase = 'runup'
    clock = 0
    ring.visible = false
  }
  const launch = 0.42

  setup()
  return {
    shoot,
    setCurl: (c) => (curl = Math.max(-1, Math.min(1, c))),
    steer: noop,
    nudge: noop,
    jump: noop,
    dispose() {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
    },
    update(dt, now) {
      clock += dt
      excite = Math.max(0, excite - dt * 0.4)
      crowd(now, 0.25 + excite)
      net.ripple(phase === 'after' && shot?.result === 'goal' ? afterT : -1)
      // aim ring and preview dots
      ring.position.set(aim.x, aim.y, GOAL.z + 0.05)
      if (o.view) ring.visible = false
      ringGlow.material.opacity = 0.45 + Math.sin(now * 6) * 0.15
      dots.forEach((d, i) => {
        d.visible = phase === 'aim' && !o.view
        const p = ballAt(from, aim, curl, o.drill, ((i + 1) / dots.length) * 0.4)
        d.position.set(p[0], p[1], p[2])
      })
      if (phase === 'aim') o.onPower?.(powerAt(now - powerT0))

      // the keeper bounces on his line, then dives: the clip is timed so he is fully stretched as the ball arrives
      const plan = shot?.keeper
      if (phase === 'aim' || phase === 'runup' || !plan) {
        keeper.at('GK_Ready', now)
        keeper.root.position.set(Math.sin(now * 2.2) * 0.12, 0, GOAL.z + 0.3)
      } else {
        const fly = phase === 'flight' ? clock : shot!.time + afterT
        const hit = keeperAt(kClip)
        const ct = fly < shot!.time ? (fly / shot!.time) * hit : hit + (fly - shot!.time)
        const side = kClip.endsWith('_L') ? 'L' : kClip.endsWith('_R') ? 'R' : ''
        if (side && phase === 'after' && afterT > 1.0) keeper.at(`GK_Recover_${side}`, afterT - 1.0)
        else keeper.at(kClip, ct)
        // where his feet go so that his gloves meet a saved ball, and miss a goal
        const rc = reachOf(kClip)
        let gx = shot!.to.x
        const gy = shot!.to.y
        if (shot!.result !== 'saved') gx = plan.x * 0.9 + (Math.abs(plan.x * 0.9 - shot!.to.x) < 0.4 ? Math.sign(plan.x * 0.9 - shot!.to.x || 1) * 0.4 : 0)
        const tx = Math.max(-GOAL.halfW, Math.min(GOAL.halfW, gx - rc.x))
        const ty = Math.max(-rc.low + 0.01, Math.min(0.55, gy - rc.y))
        const k = seg(ct, 0.08, hit)
        const down = 1 - seg(ct, hit + 0.1, hit + 0.35) // back onto the grass after the stretch: the landing pose is measured from his feet
        keeper.root.position.set(lerp(kFrom, tx, k), ty * k * down, GOAL.z + 0.3)
      }

      // the wall jumps when the ball is struck
      wall.forEach((w, i) => {
        if (phase === 'flight' || (phase === 'runup' && clock > launch - 0.1)) {
          const hop = clamp01((phase === 'flight' ? clock + 0.1 : clock - launch + 0.1) / 0.6)
          w.at('Wall_Jump', hop * 0.6 + i * 0.01)
          w.root.position.y = Math.sin(clamp01((phase === 'flight' ? clock + 0.1 : clock - launch + 0.1) / 0.6) * Math.PI) * 0.05 // a small hop: the rules in pitch.ts count the wall at its standing height, so a ball over it must not pass through a head
        } else {
          w.at('Wall_Idle', now + i * 0.7)
          w.root.position.y = 0
        }
      })

      // the kicker
      if (phase === 'aim') me.at('Idle_Loop', now)
      else if (phase === 'runup') {
        const k = seg(clock, 0, launch)
        me.root.position.set(lerp(runFrom.x, from.x - 0.18, k), 0, lerp(runFrom.z, from.z + 0.3, k))
        if (clock < launch * 0.8) me.at('Jog_Fwd_Loop', clock * 1.3)
        else {
          me.at('Idle_Loop', 0.2)
          kickPose(me, clamp01((clock - launch * 0.8) / 0.35))
        }
        if (clock >= launch + 0.06) {
          phase = 'flight'
          clock = 0
        }
      } else if (phase === 'flight') {
        me.at('Idle_Loop', 0.2)
        kickPose(me, clamp01((clock + 0.14) / 0.35))
      } else if (phase === 'after') {
        if (shot!.result === 'goal') {
          me.at('Jump_Loop', afterT)
          armsUp(me, 1)
        } else {
          me.at('Idle_Loop', afterT)
          me.overlay('head', 'x', 0.45)
          me.overlay('upper_arm.R', 'z', -0.35)
          me.overlay('upper_arm.L', 'z', 0.35)
        }
      }

      // the ball
      if (phase === 'flight' && shot) {
        // Nothing passes through anything: a blocked ball stops on the front of the wall, a saved one in the keeper's hands.
        const dist = from.z - GOAL.z
        const gloves = keeper.root.position.z + reachOf(kClip).z + 0.1
        const end = shot.blockedAt !== undefined ? shot.blockedAt - 0.22 / dist : shot.result === 'saved' ? 1 - Math.max(0.1, gloves - GOAL.z) / dist : 1
        const u = Math.min(end, clock / shot.time)
        const p = ballAt(from, shot.to, curl, o.drill, u)
        bl.position.set(p[0], p[1], p[2])
        bl.rotation.x -= dt * 22
        bl.rotation.y += dt * curl * 18
        // the camera follows the ball a little
        cam.lookAt(lerp(from.x * 0.35, p[0], 0.35), lerp(0.45, p[1], 0.3), GOAL.z)
        if (u >= end) {
          const q = ballAt(from, shot.to, curl, o.drill, Math.max(0, u - 0.02))
          const r = shot.result
          const sx = Math.sign(shot.to.x || 1)
          if (r === 'goal' || r === 'wide' || r === 'over') vel.set((p[0] - q[0]) * 30, (p[1] - q[1]) * 30, (p[2] - q[2]) * 30)
          else if (r === 'saved') vel.set(caught ? 0 : sx * 2.2, caught ? 0 : 1.6, caught ? 0 : 2.4)
          else if (r === 'wall') vel.set((Math.random() - 0.5) * 2, 1.8, 3)
          else vel.set(-sx * 1.2, r === 'bar' ? 1.8 : 0.6, 3.2)
          if (r === 'goal') excite = 1.2
          phase = 'after'
          afterT = 0
          results.push(r)
          o.onEvent({ type: 'shot', attempt: n, outcome: shot })
        }
      } else if (phase === 'after' && shot) {
        afterT += dt
        // simple flight: gravity, the net catches a goal, the ground bounces
        vel.y -= 9 * dt
        bl.position.addScaledVector(vel, dt)
        const b = bl.position
        if (shot.result === 'goal') {
          // the net holds it: back, sides and roof
          if (b.z < GOAL.z - 0.75) {
            b.z = GOAL.z - 0.75
            vel.z = Math.abs(vel.z) * 0.15
            vel.x *= 0.3
          }
          if (b.z < GOAL.z && Math.abs(b.x) > GOAL.halfW - 0.12) {
            b.x = Math.sign(b.x) * (GOAL.halfW - 0.12)
            vel.x *= -0.2
          }
          if (b.z < GOAL.z && b.y > GOAL.h - 0.12) {
            b.y = GOAL.h - 0.12
            vel.y = -Math.abs(vel.y) * 0.2
          }
        } else if (b.z < GOAL.z && b.z > GOAL.z - 0.9 && Math.abs(b.x) < GOAL.halfW + 0.12 && b.y < GOAL.h + 0.12) {
          // a miss that drops back down must not fall into the goal through the roof or side netting
          if (b.y > GOAL.h - 0.1) {
            b.y = GOAL.h + 0.12
            vel.y = Math.abs(vel.y) * 0.3
          } else {
            b.x = Math.sign(b.x || 1) * (GOAL.halfW + 0.12)
            vel.x = Math.sign(b.x) * Math.abs(vel.x) * 0.3
          }
        }
        // the advertising boards and the stand behind the goal stop a miss
        if (b.z < -5.45 && b.y < 0.75) {
          b.z = -5.45
          vel.z = Math.abs(vel.z) * 0.3
        } else if (b.z < -6.2) {
          b.z = -6.2
          vel.z = Math.abs(vel.z) * 0.2
        }
        if (bl.position.y < 0.1) {
          bl.position.y = 0.1
          vel.y = Math.abs(vel.y) * 0.45
          vel.x *= 0.8
          vel.z *= 0.8
        }
        bl.rotation.x -= dt * vel.length() * 4
        if (caught) {
          // held in both gloves, against his chest
          keeper.root.updateMatrixWorld(true)
          const l = keeper.bone('hand.L').localToWorld(new THREE.Vector3(0, -0.07, 0)), rr = keeper.bone('hand.R').localToWorld(new THREE.Vector3(0, -0.07, 0))
          bl.position.copy(l.add(rr).multiplyScalar(0.5)).add(new THREE.Vector3(0, 0, 0.08))
          vel.set(0, 0, 0)
        }
        if (afterT > 2.1) {
          n++
          if (n >= KICKS) {
            phase = 'end'
            o.onEvent({ type: 'done', result: drillResult(o.drill, results) })
          } else setup()
        }
      }
    },
  }
}

// ----- Dodge the shots -------------------------------------------------------------------------------------------------

const COUNT = 3
/**
 * Five shooters across the box fire at the player, who slides along his line and jumps the low ones.
 * Every ball is telegraphed: the shooter glows red as he winds up, then a ring on the grass shows where it will arrive
 * (an orange ring that follows you is a curler that has not committed yet). A hit freezes the frame for a moment and
 * shakes the camera; a close call slows time down.
 */
function dodgeGame(scene: THREE.Scene, cam: THREE.PerspectiveCamera, o: PitchOpts): Game {
  const crowd = arena(scene)
  goal(scene, 0, GOAL.z)
  shadowLight(scene, new THREE.Vector3(0, 0, 0), 7)
  const balls = barrage(`${o.seed}:${Math.floor(Math.random() * 1e6)}`, o.skill.press)
  const endT = balls[balls.length - 1].at + 1.6

  const me = person(o.kit ?? HOME)
  me.root.rotation.order = 'YXZ'
  me.root.rotation.y = Math.PI
  scene.add(me.root)
  const shooters = SHOOTERS.map((s, i) => {
    const a = person({ ...AWAY, skin: SKINS[(i + 1) % SKINS.length], hair: HAIRS[i % HAIRS.length] })
    a.root.position.set(s.x, 0, s.z)
    scene.add(a.root)
    const glow = glowSprite(0xff3b30, 1.3, 0)
    glow.position.set(s.x, 0.55, s.z)
    scene.add(glow)
    return { a, glow }
  })
  const proto = realBall(0.1)
  const ringGeo = new Map<number, THREE.RingGeometry>()
  const state = balls.map((b) => {
    const mesh = proto.clone()
    mesh.visible = false
    scene.add(mesh)
    const rad = KINDS[b.kind].radius
    if (!ringGeo.has(rad)) ringGeo.set(rad, new THREE.RingGeometry(rad - 0.07, rad, 40).rotateX(-Math.PI / 2))
    const ring = new THREE.Mesh(ringGeo.get(rad)!, new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.9, depthWrite: false }))
    ring.position.set(0, 0.02, RUNNER_Z)
    ring.renderOrder = 4
    ring.visible = false
    scene.add(ring)
    return { mesh, ring, aim: undefined as number | undefined, result: undefined as DodgeResult | undefined, vel: new THREE.Vector3(), age: 0 }
  })
  const results: DodgeResult[] = []
  const r = newRunner()

  let t = -COUNT
  let shown = COUNT + 1
  let want: number | null = 0
  let steerDir = 0
  let freeze = 0
  let slow = 0
  let shake = 0
  let hitAt = -9
  let excite = 0
  let yaw = Math.PI
  let phase = 0
  let camX = 0
  let finished = false
  const live = () => t >= 0 && t <= endT

  return {
    shoot: noop,
    setCurl: noop,
    steer(d) {
      steerDir = Math.max(-1, Math.min(1, d))
      if (d === 0) want = null // let go: brake to a natural stop
    },
    nudge(dx) {
      if (live()) want = Math.max(-RANGE, Math.min(RANGE, (want ?? r.x) + dx))
    },
    jump() {
      if (live()) jump(r, t)
    },
    dispose: noop,
    update(dt, now) {
      // hit-stop on a hit, slow motion on a close call
      let g = dt
      if (freeze > 0) {
        freeze -= dt
        g = 0
      } else if (slow > 0) {
        slow -= dt
        g = dt * 0.35
      }
      const before = t
      t += g
      excite = Math.max(0, excite - dt * 0.5)
      crowd(now, 0.25 + excite)
      if (t < 0 && Math.ceil(-t) !== shown) {
        shown = Math.ceil(-t)
        o.onEvent({ type: 'count', n: shown })
      }
      if (before < 0 && t >= 0) o.onEvent({ type: 'count', n: 0 })

      // the player
      // the stick sets the speed: half pushed is half speed
      if (steerDir) want = Math.sign(steerDir) * RANGE // run that way, at the speed the stick is pushed
      if (live()) stepRunner(r, want, t, g, steerDir ? Math.abs(steerDir) : 1)
      else r.vx = 0
      const h = heightAt(r, t)
      const down = t < r.downUntil
      me.root.position.set(r.x, h, RUNNER_Z)
      me.root.rotation.x = 0
      const gt = gait(r.vx)
      phase = advance(phase, r.vx, g)
      if (t > endT - 0.4) {
        const good = outcomeIndex(drillResult('dribble', results)) === 0
        if (good) {
          me.at('Jump_Loop', t)
          armsUp(me, 1)
        } else {
          me.at('Idle_Loop', t)
          me.overlay('head', 'x', 0.45)
        }
      } else if (down) {
        const k = clamp01((t - hitAt) / STAGGER)
        me.at('Hit_Chest', k * 0.6)
        me.root.rotation.x = -Math.sin(k * Math.PI) * 0.7 // knocked back, towards the camera, then up again
      } else if (h > 0) me.at('Jump_Loop', 0.3)
      else if (gt.run > 0) {
        // the stride follows the distance covered, so the planted foot stays put (src/pitch/gait.ts)
        const jog = phase * me.duration('Jog_Fwd_Loop'), sprint = phase * me.duration('Sprint_Loop')
        if (gt.sprint > 0) me.mix('Jog_Fwd_Loop', jog, 'Sprint_Loop', sprint, gt.sprint)
        else if (gt.run < 1) me.mix('Idle_Loop', now, 'Jog_Fwd_Loop', jog, gt.run)
        else me.at('Jog_Fwd_Loop', jog)
      } else {
        me.at('Idle_Loop', now)
        me.overlay('upper_arm.R', 'z', -0.3)
        me.overlay('upper_arm.L', 'z', 0.3)
      }
      // he turns his body the way he runs (feet travel along his facing), and his chest and head back to the shooters
      const toYaw = Math.PI - Math.sign(r.vx) * gt.turn
      yaw += (toYaw - yaw) * Math.min(1, dt * 12)
      me.root.rotation.y = yaw
      if (!down && t <= endT - 0.4) {
        const back = Math.PI - yaw
        me.overlay('spine.003', 'y', Math.max(-0.45, Math.min(0.45, back * 0.3)))
        me.overlay('neck', 'y', Math.max(-0.5, Math.min(0.5, back * 0.3)))
        me.overlay('head', 'y', Math.max(-0.6, Math.min(0.6, back * 0.35)))
      }

      // the shooters wind up (glowing), strike, and follow through
      shooters.forEach(({ a, glow }, s) => {
        const sp = SHOOTERS[s]
        a.root.rotation.y = Math.atan2(r.x - sp.x, RUNNER_Z - sp.z)
        const cur = balls.find((b) => b.shooter === s && t >= strikeAt(b) - WINDUP && t < strikeAt(b) + 0.4)
        if (cur) {
          a.at('Idle_Loop', 0.2)
          kickPose(a, clamp01((t - strikeAt(cur) + 0.33) / 0.6))
          glow.material.opacity = t < strikeAt(cur) ? 0.55 + Math.sin(now * 22) * 0.3 : 0
        } else {
          a.at('Idle_Loop', now + s * 0.6)
          glow.material.opacity = 0
        }
      })

      // the balls
      balls.forEach((b, i) => {
        const st = state[i]
        const strike = strikeAt(b)
        if (st.aim === undefined && t >= lockAt(b)) st.aim = aimFor(b, r.x, r.vx)
        const aim = st.aim ?? r.x // a curler homes in on you until it commits
        if (st.result === undefined) {
          st.mesh.visible = t >= strike - WINDUP
          const p = incomingAt(b, aim, clamp01((t - strike) / b.flight))
          st.mesh.position.set(p[0], p[1], p[2])
          if (t >= strike) st.mesh.rotation.x -= g * 25
          st.ring.visible = t >= strike && t < b.at
          st.ring.position.x = aim
          const locked = st.aim !== undefined
          const mat = st.ring.material as THREE.MeshBasicMaterial
          mat.color.setHex(locked ? 0xff3b30 : 0xff9f1a)
          mat.opacity = locked ? 0.75 + 0.2 * Math.sin(now * 18) : 0.4 + 0.3 * Math.sin(now * 10)
          if (t >= b.at) {
            const res = judgeBall(b, aim, r, t)
            st.result = res
            results.push(res)
            st.ring.visible = false
            if (res === 'hit') {
              // the ball stops on his body and bounces off it, never through him
              knockDown(r, t)
              want = r.x
              hitAt = t
              freeze = 0.13
              shake = 0.35
              st.mesh.position.set(Math.max(r.x - 0.2, Math.min(r.x + 0.2, p[0])), p[1], RUNNER_Z - 0.25)
              st.vel.set(Math.sign(p[0] - r.x || 1) * 1.2, 1.8, -3)
            } else {
              const q = incomingAt(b, aim, 0.98)
              st.vel.set((p[0] - q[0]) / (0.02 * b.flight), (p[1] - q[1]) / (0.02 * b.flight), (p[2] - q[2]) / (0.02 * b.flight))
              excite = Math.min(1.6, excite + (res === 'close' ? 0.7 : 0.35))
              if (res === 'close') slow = 0.45
            }
            o.onEvent({ type: 'dodge', n: i, result: res })
          }
        } else if (st.mesh.visible) {
          // after: gravity and the grass; gone once it flies past the camera
          st.age += g
          st.vel.y -= 9 * g
          st.mesh.position.addScaledVector(st.vel, g)
          if (st.mesh.position.y < 0.1) {
            st.mesh.position.y = 0.1
            st.vel.y = Math.abs(st.vel.y) * 0.45
            st.vel.x *= 0.8
            st.vel.z *= 0.8
          }
          st.mesh.rotation.x -= g * st.vel.length() * 4
          if (st.mesh.position.z > cam.position.z - 0.4 || st.age > 2.5) st.mesh.visible = false
        }
      })

      if (!finished && t > endT) {
        finished = true
        o.onEvent({ type: 'done', result: drillResult('dribble', results) })
      }

      // the camera follows him along the line; a hit shakes it
      shake = Math.max(0, shake - dt)
      const sh = shake > 0 ? (Math.random() - 0.5) * 0.14 * (shake / 0.35) : 0
      // a narrow (portrait) screen follows the player further, or he runs off its edge
      const narrow = cam.aspect < 0.8
      camX += (r.x * (narrow ? 0.9 : 0.55) - camX) * Math.min(1, dt * FEEL.cameraFollow)
      cam.position.set(camX + sh, 2.3 + sh * 0.5, RUNNER_Z + 3.2)
      cam.lookAt(camX * (narrow ? 0.85 : 0.5), 0.35, -1.2)
    },
  }
}
