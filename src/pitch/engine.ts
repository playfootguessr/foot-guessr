import * as THREE from 'three'
import { actor, loadFigure, type Actor } from '../season3d/actors'
import { add, adBoard, canvasTex, clamp01, floodlight, glowSprite, goal, lambert, lerp, seg, stage, stands, turf, type Kit, SKINS } from '../season3d/kit'
import {
  DEFENDERS, GOAL, KICKS, LANES, LANE_TIME, PENALTY_SPOT, RUN_SPEED, SHADOW, ballAt, defenderLane, dribbleCourse, drillResult, freeKickSpot, judgeDuel,
  powerAt, resolveShot, wallFor, type Aim, type Defender, type Drill, type DrillResult, type DuelResult, type Lane, type LaneChange, type ShotOutcome, type Skill, type Spot,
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
  | { type: 'duel'; n: number; result: DuelResult }
  | { type: 'done'; result: DrillResult }
export type PitchOpts = { drill: Drill; skill: Skill; seed: string; kit?: Kit; onEvent: (e: PitchEvent) => void; onPower?: (p: number) => void; /** Development stills only: a fixed camera. */ view?: { pos: number[]; look: number[] } }
export type PitchHandle = { shoot: () => void; setCurl: (c: number) => void; lane: (dir: -1 | 1) => void; skillMove: () => void; dispose: () => void }

const HOME: Kit = { shirt: 0xd9473f, shorts: 0xf4f4f4, socks: 0xd9473f, trim: 0xffffff }
const AWAY: Kit = { shirt: 0x2f6df0, shorts: 0x1b2a6b, socks: 0x2f6df0, trim: 0xffffff }
const KEEPER: Kit = { shirt: 0x39c26a, shorts: 0x15171f, socks: 0x15171f, trim: 0x15171f }
const CROWD = [0xdfe3f0, 0xd9473f, 0x2f6df0, 0xf2d230]

const armsUp = (a: Actor, k: number) => {
  a.overlay('upper_arm.R', 'x', -2.9 * k)
  a.overlay('upper_arm.L', 'x', -2.9 * k)
}
/** Right-foot kick on top of a standing clip; k in 0..1, contact near 0.55. */
function kickPose(a: Actor, k: number) {
  const s = seg(k, 0.15, 0.55), f = seg(k, 0.55, 0.9)
  a.overlay('thigh.R', 'x', lerp(0.9, -1.3, s) * (1 - f * 0.4))
  a.overlay('shin.R', 'x', lerp(1.3, 0.1, s))
  a.overlay('spine.002', 'x', lerp(-0.1, 0.2, s))
}
const HAIRS = [0x2a1c14, 0x0f0d0c, 0x6b4423, 0xc8a165]
/** A season figure with real materials, shadows and a face. */
function person(k: Kit): Actor {
  const a = actor(k)
  dressUp(a, k.skin ?? 0xf1c9a5, k.hair ?? 0x2a1c14)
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
    cam.fov = w / h < 0.8 ? 62 : 48
    cam.updateProjectionMatrix()
  }
  size()
  const ro = new ResizeObserver(size)
  ro.observe(el)

  const game = o.drill === 'dribble' ? dribbleGame(scene, cam, o) : kickGame(scene, cam, renderer.domElement, o)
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
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') game.lane(-1)
    else if (e.key === 'ArrowRight') game.lane(1)
    else if (e.key === 'ArrowUp' || e.key === ' ' || e.key === 'Enter') {
      if (o.drill === 'dribble') game.skillMove()
      else game.shoot()
    } else return
    e.preventDefault()
  }
  window.addEventListener('keydown', keys)
  return {
    shoot: game.shoot,
    setCurl: game.setCurl,
    lane: game.lane,
    skillMove: game.skillMove,
    dispose() {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', keys)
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

type Game = { update: (dt: number, now: number) => void; shoot: () => void; setCurl: (c: number) => void; lane: (d: -1 | 1) => void; skillMove: () => void; dispose: () => void }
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
  scene.add(keeper.root)
  const me = person(o.kit ?? HOME)
  me.root.rotation.y = Math.PI
  scene.add(me.root)
  const wall: Actor[] = o.drill === 'freekick' ? [0, 1, 2, 3].map((i) => person({ ...AWAY, skin: SKINS[i % SKINS.length], hair: HAIRS[i % HAIRS.length] })) : []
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
    phase = 'runup'
    clock = 0
    ring.visible = false
  }
  const launch = 0.42

  setup()
  return {
    shoot,
    setCurl: (c) => (curl = Math.max(-1, Math.min(1, c))),
    lane: noop,
    skillMove: noop,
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

      // the keeper bounces on his line, then dives
      const plan = shot?.keeper
      const flightK = phase === 'flight' ? clock : phase === 'after' ? 9 : -1
      if (phase === 'aim' || phase === 'runup' || !plan) {
        keeper.at('Idle_Loop', now)
        armsUp(keeper, 0.35)
        keeper.root.position.x = Math.sin(now * 2.2) * 0.12
        keeper.root.rotation.z = 0
        keeper.root.position.y = 0
      } else {
        const e = seg(flightK, 0.02, Math.min(0.55, shot!.time * 0.9))
        keeper.at('Jump_Loop', 0.3)
        armsUp(keeper, 1)
        const side = Math.sign(plan.x)
        let kx = plan.x * 0.72
        if (shot!.result === 'saved') kx = shot!.to.x - side * 0.28 // his body, so his hands meet the ball
        else if (shot!.result === 'goal' && Math.abs(kx - shot!.to.x) < 0.45) kx = shot!.to.x + Math.sign(kx - shot!.to.x || 1) * 0.45 // the ball goes past him, not through him
        keeper.root.position.x = lerp(keeper.root.position.x, kx, Math.min(1, dt * 14 * (e + 0.2)))
        keeper.root.rotation.z = -side * e * (plan.y > 0.6 ? 1.0 : 1.35)
        keeper.root.position.y = side === 0 ? Math.sin(e * Math.PI) * 0.25 : Math.sin(Math.min(e, 0.7) / 0.7 * Math.PI * 0.5) * (plan.y > 0.6 ? 0.42 : 0.12)
      }

      // the wall jumps when the ball is struck
      wall.forEach((w, i) => {
        if (phase === 'flight' || (phase === 'runup' && clock > launch - 0.1)) {
          w.at('Jump_Loop', 0.35 + i * 0.02)
          w.root.position.y = Math.sin(clamp01((phase === 'flight' ? clock + 0.1 : clock - launch + 0.1) / 0.6) * Math.PI) * 0.05 // a small hop: the rules in pitch.ts count the wall at its standing height, so a ball over it must not pass through a head
        } else {
          w.at('Idle_Loop', now + i * 0.7)
          w.root.position.y = 0
          w.overlay('upper_arm.R', 'x', 0.4)
          w.overlay('upper_arm.L', 'x', 0.4)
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
        const end = shot.blockedAt !== undefined ? shot.blockedAt - 0.22 / dist : shot.result === 'saved' ? 1 - 0.42 / dist : 1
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
          else if (r === 'saved') vel.set(sx * 2.2, 1.6, 2.4)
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

// ----- Dribbling -------------------------------------------------------------------------------------------------------

const PLAYER_Z = 2
const COUNT = 3
function dribbleGame(scene: THREE.Scene, cam: THREE.PerspectiveCamera, o: PitchOpts): Game {
  stage(scene, { clouds: true, sky: 0x0e1c2a, fog: [10, 26] })
  // A long pitch whose stripes scroll under the player, so the run can last as long as it needs.
  const stripes = canvasTex(256, 256, (g, w, h) => {
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? '#2a8a3f' : '#2f9847'
      g.fillRect(0, (i * h) / 4, w, h / 4 + 1)
    }
    for (let i = 0; i < 300; i++) {
      g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,30,0,.06)'
      g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2)
    }
    g.fillStyle = 'rgba(255,255,255,.85)'
    g.fillRect(0, 0, 4, h)
    g.fillRect(w - 4, 0, 4, h)
  })
  stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping
  stripes.repeat.set(1, 10)
  const scroll = { value: 0 }
  const ground = add(scene, new THREE.Mesh(new THREE.PlaneGeometry(5.2, 60).rotateX(-Math.PI / 2), lambert(0xffffff, { map: stripes })), 0, 0, -20)
  ground.receiveShadow = true
  grass(ground.material, scroll)
  const outside = add(scene, new THREE.Mesh(new THREE.PlaneGeometry(80, 120).rotateX(-Math.PI / 2), lambert(0x1f6a33)), 0, -0.02, -20)
  outside.receiveShadow = true
  shadowLight(scene, new THREE.Vector3(0, 0, 0), 8)
  // Ad boards along both touchlines, scrolling with the grass.
  const adTex = canvasTex(512, 32, (g, w, h) => {
    const words = ['FOOTBALL GUESSR', 'CAREER', 'GOAL', 'FANS']
    const cols = ['#1f4fa8', '#c23b3b', '#26864a', '#6a3fb5']
    words.forEach((s, i) => {
      g.fillStyle = cols[i]
      g.fillRect((i * w) / 4, 0, w / 4, h)
      g.fillStyle = '#fff'
      g.font = 'bold 18px system-ui, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(s, (i + 0.5) * (w / 4), h / 2 + 1)
    })
  })
  adTex.wrapS = THREE.RepeatWrapping
  adTex.repeat.set(8, 1)
  for (const s of [-1, 1]) {
    const b = add(scene, new THREE.Mesh(new THREE.PlaneGeometry(60, 0.45), new THREE.MeshBasicMaterial({ map: adTex })), s * 3.4, 0.25, -20)
    b.rotation.y = -s * Math.PI / 2
  }
  const crowdL = stands(scene, { x: -6, z: -8, w: 30, rows: 4, rotY: Math.PI / 2, colors: CROWD, seed: 9, flashes: 10 })
  const crowdR = stands(scene, { x: 6, z: -8, w: 30, rows: 4, rotY: -Math.PI / 2, colors: CROWD, seed: 4, flashes: 10 })
  floodlight(scene, -6, -22, [0, 0, 1])
  floodlight(scene, 6, -22, [0, 0, 1])

  const course: Defender[] = dribbleCourse(o.seed + ':' + Math.floor(Math.random() * 1e6), o.skill.press)
  const endT = course[course.length - 1].at + 1.6
  const me = person(o.kit ?? HOME)
  me.root.rotation.order = 'YXZ'
  me.root.rotation.y = Math.PI
  scene.add(me.root)
  const bl = realBall(0.1)
  scene.add(bl)
  const foes = course.map((_, i) => {
    const a = person({ ...AWAY, skin: SKINS[(i + 1) % SKINS.length], hair: HAIRS[i % HAIRS.length] })
    a.root.rotation.order = 'YXZ'
    scene.add(a.root)
    return a
  })
  const net = goal(scene, 0, -30)
  const keeper = person({ ...KEEPER, skin: SKINS[2] })
  scene.add(keeper.root)

  let t = -COUNT
  let shown = COUNT + 1
  const changes: LaneChange[] = []
  const skills: number[] = []
  let want: Lane = 1
  let x = LANES[1]
  const results: DuelResult[] = []
  let fallAt = -9
  let excite = 0
  let finished = false
  let scored = false

  return {
    shoot: noop,
    setCurl: noop,
    lane(dir) {
      if (t < 0 || t > endT) return
      const next = Math.max(0, Math.min(2, want + dir)) as Lane
      if (next === want) return
      want = next
      changes.push({ t, lane: next })
    },
    skillMove() {
      if (t < 0 || t > endT) return
      if (skills.length && t - skills[skills.length - 1] < 0.5) return
      skills.push(t)
    },
    dispose: noop,
    update(dt, now) {
      const before = t
      t += dt
      excite = Math.max(0, excite - dt * 0.5)
      crowdL.update(now, 0.3 + excite)
      crowdR.update(now, 0.3 + excite)
      if (t < 0 && Math.ceil(-t) !== shown) {
        shown = Math.ceil(-t)
        o.onEvent({ type: 'count', n: shown })
      }
      if (before < 0 && t >= 0) o.onEvent({ type: 'count', n: 0 })
      const run = Math.max(0, Math.min(t, endT))
      // grass and boards scroll under the player
      stripes.offset.y = (run * RUN_SPEED) / 6
      scroll.value = run * RUN_SPEED
      adTex.offset.x = (run * RUN_SPEED) / 7.5
      // the player glides between lanes
      x += (LANES[want] - x) * Math.min(1, dt / (LANE_TIME * 0.5))
      const falling = t - fallAt < 0.7
      const lastSkill = skills.length ? t - skills[skills.length - 1] : 9
      if (t < 0) me.at('Idle_Loop', now)
      else if (t > endT + 0.2) {
        if (scored) {
          me.at('Jump_Loop', t)
          armsUp(me, 1)
        } else me.at('Idle_Loop', t)
      } else me.at('Sprint_Loop', t * 1.1)
      me.root.position.set(x, 0, PLAYER_Z)
      // a skill move is a quick spin; a tackle knocks the player over for a moment
      me.root.rotation.y = Math.PI + (lastSkill < 0.4 ? seg(lastSkill, 0, 0.4) * Math.PI * 2 : 0) + (LANES[want] - x) * -0.5
      me.root.rotation.x = falling ? Math.sin(((t - fallAt) / 0.7) * Math.PI) * 1.1 : 0
      me.root.position.y = falling ? Math.sin(((t - fallAt) / 0.7) * Math.PI) * 0.08 : 0
      // the ball at his feet (knocked loose in a tackle)
      const loose = falling ? Math.sin(((t - fallAt) / 0.7) * Math.PI) : 0
      if (t <= endT) {
        bl.position.set(x + loose * 0.7, 0.1 + Math.abs(Math.sin(t * 9)) * 0.04 + loose * 0.3, PLAYER_Z - 0.34 - loose * 0.4)
        bl.rotation.x -= dt * 14
      }

      // defenders run at the player
      course.forEach((d, i) => {
        const a = foes[i]
        const z = PLAYER_Z - (d.at - t) * RUN_SPEED
        const res = results[i]
        const target = t >= d.at - SHADOW ? defenderLane(d, changes) : d.lane
        const shift = d.shadow ? seg(t, d.at - SHADOW, d.at - SHADOW + 0.35) : 1
        const lx = d.shadow ? lerp(LANES[d.lane], LANES[target], shift) : LANES[d.lane]
        a.root.visible = z > -24 && z < 7
        // a tackle comes in from the side, at the ball, never through the player's body
        const tx = res === 'tackled' ? x + (Math.sign(lx - x) || 1) * 0.55 : lx
        a.root.position.set(tx, 0, res === 'tackled' ? Math.min(z, PLAYER_Z - 0.3) : z)
        a.root.rotation.x = 0
        if (t < d.at - 0.25) a.at('Sprint_Loop', t + i * 0.3)
        else if (res === 'skill') {
          // beaten: he stumbles past
          a.at('Hit_Chest', 0.2)
          a.root.rotation.x = -seg(t, d.at, d.at + 0.4) * 1.3
        } else if (res === 'tackled') {
          // the slide tackle
          a.at('Sprint_Loop', 0.1)
          a.root.rotation.x = -seg(t, d.at - 0.25, d.at) * 1.35
          a.root.position.y = seg(t, d.at - 0.25, d.at) * 0.17
        } else a.at('Sprint_Loop', t + i * 0.3)
        if (t >= d.at && res === undefined) {
          const r = judgeDuel(d, changes, skills)
          results[i] = r
          if (r === 'tackled') fallAt = t
          else excite = Math.min(1.5, excite + (r === 'skill' ? 0.8 : 0.4))
          o.onEvent({ type: 'duel', n: i, result: r })
        }
      })

      // Nobody walks through anybody: a defender closer than a body's width to the player steps aside
      // (a beaten one is pushed off to the side he was beaten on), and defenders keep apart from each other too.
      const R = 0.5
      foes.forEach((a, i) => {
        if (!a.root.visible || results[i] === 'tackled') return
        const p = a.root.position
        const dx = p.x - x, dz = p.z - PLAYER_Z
        if (Math.abs(dz) < R && Math.abs(dx) < R) p.x = x + (dx >= 0 ? 1 : -1) * R
        for (let j = 0; j < i; j++) {
          const q = foes[j].root.position
          if (foes[j].root.visible && Math.abs(q.z - p.z) < R && Math.abs(q.x - p.x) < R) p.x = q.x + (p.x >= q.x ? 1 : -1) * R
        }
        p.x = Math.max(-2.3, Math.min(2.3, p.x)) // and nobody leaves the pitch
      })

      // the goal comes into view at the end; the finish goes in if the run was good
      const gz = PLAYER_Z - (endT + 0.9 - run) * RUN_SPEED - 0.2
      net.group.position.z = gz
      keeper.root.position.set(0, 0, gz + 0.3)
      keeper.root.rotation.y = 0
      if (t > endT) {
        const k = clamp01((t - endT) / 0.6)
        const made = results.filter((r) => r !== 'tackled').length
        scored = made >= Math.ceil(DEFENDERS / 2)
        const side = want === 0 ? -1.4 : 1.4
        bl.position.set(lerp(x, scored ? side : 0.1, k), 0.1 + Math.sin(k * Math.PI) * 0.5 + (scored ? k * 0.4 : 0), lerp(PLAYER_Z - 0.34, gz + (scored ? -0.5 : 0.35), k))
        keeper.at('Jump_Loop', 0.3)
        armsUp(keeper, 1)
        keeper.root.rotation.z = scored ? Math.sign(side) * seg(t, endT, endT + 0.5) * 1.2 : 0
        keeper.root.position.x = scored ? -Math.sign(side) * seg(t, endT, endT + 0.5) * 0.9 : 0
        net.ripple(scored ? t - endT - 0.6 : -1)
        if (scored && k >= 1) excite = Math.max(excite, 1.2)
        if (!finished && t > endT + 2.2) {
          finished = true
          o.onEvent({ type: 'done', result: drillResult('dribble', results) })
        }
      } else {
        keeper.at('Idle_Loop', now)
        keeper.root.rotation.z = 0
        keeper.root.position.x = 0
      }

      cam.position.set(x * 0.8, 1.75, PLAYER_Z + 2.9)
      cam.lookAt(x * 0.3, 0.45, PLAYER_Z - 4)
    },
  }
}
