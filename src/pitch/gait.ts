import { CLIPS, footSpeed } from '../character/clips'

/**
 * How the dodger's legs follow his real speed, so his planted foot does not slide.
 * The run cycles are key poses (src/character/clips.ts); how fast the planted foot moves back at normal playback is measured
 * from them with forward kinematics, so these numbers always match the clips.
 * The body turns toward where he runs (feet travel along his facing), and his head and chest turn back to the shooters.
 */
export const CLIP = {
  jog: { dur: CLIPS.Jog_Fwd_Loop.dur, speed: footSpeed('Jog_Fwd_Loop') },
  sprint: { dur: CLIPS.Sprint_Loop.dur, speed: footSpeed('Sprint_Loop') },
}
/** Below this speed he stands; jogging is fully in at JOG_FULL; sprinting blends in between SPRINT_FROM and SPRINT_FULL (heights/s). */
export const STAND = 0.1, JOG_FULL = 0.4, SPRINT_FROM = 3, SPRINT_FULL = 4.5
/** How far the body turns toward the run at full turn (rad); full turn from TURN_FULL heights/s. */
export const TURN = Math.PI / 2, TURN_FULL = 0.5

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
export type Gait = {
  /** 0 = standing (idle clip), 1 = running */
  run: number
  /** 0 = jog clip, 1 = sprint clip */
  sprint: number
  /** body turn toward the run, rad (0 = facing the shooters) */
  turn: number
  /** distance (heights) covered in one full cycle of the blended run, so phase advances by speed / cycle */
  cycle: number
}
export function gait(speed: number): Gait {
  const v = Math.abs(speed)
  const run = clamp01((v - STAND) / (JOG_FULL - STAND))
  const sprint = clamp01((v - SPRINT_FROM) / (SPRINT_FULL - SPRINT_FROM))
  const jogCycle = CLIP.jog.speed * CLIP.jog.dur, sprintCycle = CLIP.sprint.speed * CLIP.sprint.dur
  return { run, sprint, turn: TURN * clamp01(v / TURN_FULL), cycle: jogCycle + (sprintCycle - jogCycle) * sprint }
}
/** Advance the run phase (0..1) by the distance actually covered. */
export const advance = (phase: number, speed: number, dt: number) => (phase + (Math.abs(speed) * dt) / gait(speed).cycle) % 1
/** Foot slip: the part of the body's motion the legs do not explain, as a fraction of speed (0 = feet planted). */
export function slip(speed: number, bodyTurn: number) {
  const v = Math.abs(speed)
  if (v < 1e-6) return 0
  // legs move him along his facing at the speed the phase was advanced with; he travels sideways (perpendicular to facing the shooters)
  const along = Math.sin(bodyTurn), across = Math.cos(bodyTurn)
  const legs = gait(v).run * v * along // legs only carry the part of the motion that lies along his facing
  const dx = v - legs * along, dz = legs * across
  return Math.hypot(dx, dz) / v
}
