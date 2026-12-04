import { t } from './lib/i18n'
import { useEffect, useMemo, useState } from 'react'
import { createRng } from './lib/rng'

/** Number that counts up from 0 on mount (ease-out). */
export function CountUp({ to, ms = 900, className }: { to: number; ms?: number; className?: string }) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      setValue(Math.round(to * (1 - Math.pow(1 - t, 3))))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return <span className={className}>{value.toLocaleString('en-US')}</span>
}

/** True when the player asked their system for less motion. */
export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const COLORS = ['#db5049', '#22c55e', '#fbbf24', '#38bdf8', '#f8fafc', '#a78bfa']

/** One-shot falling confetti. Deterministic layout (no Math.random in render). */
export function Confetti({ count = 40 }: { count?: number }) {
  const bits = useMemo(() => {
    const rng = createRng(2026)
    return Array.from({ length: count }, (_, i) => ({
      left: rng() * 100,
      dx: (rng() - 0.5) * 160,
      rot: (rng() - 0.5) * 900,
      delay: rng() * 0.5,
      dur: 1.6 + rng() * 1.4,
      color: COLORS[i % COLORS.length],
    }))
  }, [count])
  return (
    <div aria-hidden="true">
      {bits.map((b, i) => (
        <span
          key={i}
          className="confetti-bit"
          style={
            {
              left: `${b.left}%`,
              background: b.color,
              '--dx': `${b.dx}px`,
              '--rot': `${b.rot}deg`,
              '--delay': `${b.delay}s`,
              '--dur': `${b.dur}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}

/** Colour for a 0-1000 score: green / gold / coral. */
export const scoreColor = (s: number) => (s >= 700 ? '#22c55e' : s >= 300 ? '#fbbf24' : '#db5049')

export const verdict = (s: number) =>
  t(s >= 1000 ? 'Perfect!' : s >= 700 ? 'Great!' : s >= 300 ? 'Not bad' : s > 0 ? 'Close-ish' : 'Unlucky')

export function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: () => void }) {
  return (
    <button
      aria-pressed={on}
      onClick={onChange}
      className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm font-semibold transition active:scale-95 ${
        on ? 'border-coral bg-coral text-white shadow-lg shadow-coral/30' : 'border-white/10 bg-white/[0.07] text-white/80 hover:bg-white/[0.14]'
      }`}
    >
      {label}
    </button>
  )
}
