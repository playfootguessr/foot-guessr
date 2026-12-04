import { useEffect, useRef, useState } from 'react'

const fmt = (n: number) => String(Math.round(n))

/**
 * A number that stands out when it moves: it counts to its new value, bounces like jelly, glows green going up or red
 * going down, and a "+3" chip floats off it. `from` animates from an earlier value on arrival (the end of a season).
 * `invert` is for numbers where lower is better (a league position). Motion is CSS only and stops when the user asks
 * for reduced motion.
 */
export function Jiggle({
  value, from, format = fmt, formatDelta, invert = false, chip = true, below = false, className = '',
}: {
  value: number
  from?: number
  format?: (n: number) => string
  formatDelta?: (n: number) => string
  invert?: boolean
  chip?: boolean
  /** Float the chip under the number instead of beside it (for numbers near the edge of a card). */
  below?: boolean
  className?: string
}) {
  const [prev, setPrev] = useState(value)
  const [bump, setBump] = useState<{ d: number; k: number } | null>(from !== undefined && from !== value ? { d: value - from, k: 1 } : null)
  if (value !== prev) {
    setPrev(value)
    setBump({ d: value - prev, k: (bump?.k ?? 0) + 1 })
  }
  const [shown, setShown] = useState(from ?? value)
  const at = useRef(from ?? value)
  useEffect(() => {
    const start = at.current
    if (start === value) return
    const t0 = performance.now()
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    const step = (now: number) => {
      const u = still ? 1 : Math.min(1, (now - t0) / 700)
      at.current = start + (value - start) * (1 - (1 - u) ** 3)
      setShown(at.current)
      if (u < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])

  const good = bump ? (bump.d > 0) !== invert : true
  const tiny = bump && Math.abs(bump.d) < 0.005
  return (
    <span className={`relative inline-block ${className}`}>
      <span key={bump?.k ?? 0} className={bump && !tiny ? (good ? 'jiggle-up' : 'jiggle-down') : 'inline-block'}>{format(shown)}</span>
      {chip && bump && !tiny && (
        <span key={'c' + bump.k} aria-hidden className={`jiggle-chip ${below ? 'jiggle-chip-below' : ''}`} style={{ color: good ? '#4ade80' : '#f87171' }}>
          {bump.d > 0 ? '+' : '−'}{(formatDelta ?? format)(Math.abs(bump.d))}
        </span>
      )}
    </span>
  )
}
