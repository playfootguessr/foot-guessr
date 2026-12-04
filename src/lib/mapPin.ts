export type LatLng = [number, number]

/** Where a keyboard-placed pin starts (centre of the world view). */
export const PIN_START: LatLng = [30, 10]

/**
 * Moves a pin with the arrow keys: 10 degrees per press, 1 with Shift held (fine tuning).
 * Latitude stops at +-85 (the map's edge); longitude wraps around the globe.
 * Returns null for any other key.
 */
export function movePin(pin: LatLng | null, key: string, fine = false): LatLng | null {
  const step = fine ? 1 : 10
  const [lat, lng] = pin ?? PIN_START
  let dLat = 0
  let dLng = 0
  if (key === 'ArrowUp') dLat = step
  else if (key === 'ArrowDown') dLat = -step
  else if (key === 'ArrowRight') dLng = step
  else if (key === 'ArrowLeft') dLng = -step
  else return null
  if (!pin) return PIN_START // first press just drops the pin at the starting point
  const wrapped = ((((lng + dLng + 180) % 360) + 360) % 360) - 180
  return [Math.max(-85, Math.min(85, lat + dLat)), wrapped]
}
