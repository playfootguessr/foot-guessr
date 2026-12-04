import { TRAINING_SKILL, type Drill } from '../lib/pitch'
import { createPitch } from './engine'

/** Development only: `#pitch-still=penalty&cam=x,y,z,lx,ly,lz&shoot=1.2` shows the pitch from a fixed camera. */
export function still(el: HTMLElement) {
  const q = new URLSearchParams(window.location.hash.slice(1))
  const drill = (q.get('pitch-still') || 'penalty') as Drill
  const c = (q.get('cam') ?? '').split(',').map(Number)
  el.style.cssText = 'position:fixed;inset:0'
  void createPitch(el, { drill, skill: TRAINING_SKILL, seed: 'still', onEvent: () => {}, view: c.length === 6 ? { pos: c.slice(0, 3), look: c.slice(3) } : undefined }).then((h) => {
    const at = Number(q.get('shoot'))
    if (at) setTimeout(() => h.shoot(), at * 1000)
  })
}
