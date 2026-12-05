import { useRef, useState } from 'react'
import { t } from '../lib/i18n'
import FEEL from '../data/pitch-feel.json'

const R = 44 // how far the knob travels, in pixels
const DEAD = FEEL.stickDeadZone

/**
 * A virtual analogue stick, like a console pad's: drag the knob and `onMove` gets -1..1 (left to right), scaled by
 * how far it is pushed; a flick up calls `onFlickUp`. Let go and it springs back to the middle.
 */
export default function Stick({ onMove, onFlickUp }: { onMove: (x: number) => void; onFlickUp?: () => void }) {
  const base = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0, on: false })
  const flicked = useRef(false)
  const read = (e: React.PointerEvent) => {
    const b = base.current!.getBoundingClientRect()
    let dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2)
    const d = Math.hypot(dx, dy)
    if (d > R) {
      dx = (dx / d) * R
      dy = (dy / d) * R
    }
    setKnob({ x: dx, y: dy, on: true })
    const v = dx / R
    onMove(Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD))
    if (dy / R < -0.75 && !flicked.current) {
      flicked.current = true
      onFlickUp?.()
    } else if (dy / R > -0.4) flicked.current = false
  }
  const end = () => {
    setKnob({ x: 0, y: 0, on: false })
    flicked.current = false
    onMove(0)
  }
  return (
    <div
      ref={base}
      role="slider"
      aria-label={t('Move')}
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={Math.round((knob.x / R) * 10) / 10}
      dir="ltr"
      className="relative h-32 w-32 touch-none rounded-full border-2 border-white/25 bg-black/35 shadow-[inset_0_0_24px_rgba(0,0,0,.6)] backdrop-blur"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        read(e)
      }}
      onPointerMove={(e) => knob.on && read(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {/* the travel ring */}
      <div className="pointer-events-none absolute inset-5 rounded-full border border-white/10" />
      <div
        className={`pointer-events-none absolute left-1/2 top-1/2 h-14 w-14 rounded-full bg-gradient-to-b from-white/90 to-white/55 shadow-[0_4px_12px_rgba(0,0,0,.55),inset_0_-4px_8px_rgba(0,0,0,.25)] ${knob.on ? '' : 'transition-transform duration-150 ease-out'}`}
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px)) scale(${knob.on ? 0.94 : 1})` }}
      />
    </div>
  )
}
