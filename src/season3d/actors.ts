import * as THREE from 'three'
import { makeActor, type Actor, type HandPose } from '../character/actor'
import { loadMannequin } from '../character/mannequin'
import type { Kit } from './kit'

/**
 * Season and pitch figures are the shared low-poly character (src/character): built in code, nothing to download or parse.
 * Kept as its own module so scenes keep importing actor() and attach() from here.
 */
export type { Actor, HandPose }
/** Parses the bundled mannequin body (no network); figures made before it resolves are low-poly. */
export const loadFigure = (): Promise<void> => loadMannequin()
/** A player in the kit colours, 1 unit tall, facing +z. */
export const actor = (kit: Kit): Actor => makeActor(kit)

/** Fix an object to a joint, sized in world units. The joint's frame is the body's (+y up, +z forward). */
export function attach(a: Actor, boneName: string, obj: THREE.Object3D) {
  const b = a.bone(boneName)
  b.add(obj)
  return { bone: b, unit: 1 }
}
