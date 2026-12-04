import { t } from './lib/i18n'
import { scoreColorOf } from './lib/scoreColor'
import { useEffect, useMemo, useState } from 'react'
import { createRng } from './lib/rng'
import type { StreakState } from './lib/progress'
import { DIFFICULTIES, type Difficulty } from './lib/difficulty'

/** Number that counts up from 0 on mount (ease-out). */
export function CountUp({ to, ms = 900, className }: { to: number; ms?: number; className?: string }) {
  const [value, setValue] = useState(() => (reducedMotion() ? to : 0))
  useEffect(() => {
    if (reducedMotion()) {
      setValue(to)
      return
    }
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

const COLORS = ['#db5049', '#34c46f', '#fbbf24', '#38bdf8', '#f4ecd8', '#a78bfa']

/** One-shot falling confetti, clipped to a fixed full-screen layer so it can never widen the page. */
export function Confetti({ count = 40, colors = COLORS }: { count?: number; /** Kit colours, for a perfect answer. */ colors?: readonly string[] }) {
  const bits = useMemo(() => {
    const rng = createRng(2026)
    return Array.from({ length: count }, (_, i) => ({
      left: rng() * 100,
      dx: (rng() - 0.5) * 160,
      rot: (rng() - 0.5) * 900,
      delay: rng() * 0.5,
      dur: 1.6 + rng() * 1.4,
      color: colors[i % colors.length],
    }))
  }, [count, colors])
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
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
export const scoreColor = scoreColorOf

export const verdict = (s: number) =>
  t(s >= 1000 ? 'Perfect!' : s >= 700 ? 'Great!' : s >= 300 ? 'Not bad' : s > 0 ? 'Close-ish' : 'Unlucky')

export function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: () => void }) {
  return (
    <button
      aria-pressed={on}
      onClick={onChange}
      className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm font-semibold transition active:scale-95 ${
        on ? 'border-grass bg-grass text-ink shadow-lg shadow-grass/30' : 'border-white/10 bg-white/[0.07] text-white/80 hover:bg-white/[0.14]'
      }`}
    >
      {label}
    </button>
  )
}


/** Easy / Normal / Hard. Lives on the Practice and Transfers set-up screens (Daily is the same for everyone). */
export function DifficultyPicker({ value, onChange }: { value: Difficulty; onChange: (d: Difficulty) => void }) {
  return (
    <section>
      <h2 className="eyebrow mb-2">{t('Difficulty')}</h2>
      <div role="radiogroup" aria-label={t('Difficulty')} className="card flex gap-1 p-1">
        {DIFFICULTIES.map((d) => (
          <button
            key={d.id}
            role="radio"
            aria-checked={value === d.id}
            onClick={() => onChange(d.id)}
            className={`min-h-11 flex-1 rounded-full px-3 py-2 text-sm font-bold transition active:scale-95 ${
              value === d.id ? 'bg-grass text-ink shadow-lg shadow-grass/30' : 'text-white/70 hover:text-white'
            }`}
          >
            {t(d.label)}
          </button>
        ))}
      </div>
      <p className="mt-1.5 px-2 text-xs text-white/70">{t(DIFFICULTIES.find((d) => d.id === value)!.blurb)}</p>
    </section>
  )
}

/** The streak line: an animated flame, the run, the best, and the streak freeze (if held or on its way). */
export function StreakPill({ streak, className = '' }: { streak: StreakState; className?: string }) {
  const freeze = streak.freezeHeld
    ? streak.freezePending
      ? t('🧊 Freeze will cover yesterday')
      : t('🧊 Freeze ready')
    : streak.current > 0
      ? t('🧊 Freeze in {n} days', { n: streak.untilFreeze })
      : null
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      <span className="chip chip-gold animate-pop">
        <span className="flame" aria-hidden="true">🔥</span>
        {t('{current}-day streak · best {best}', { current: streak.current, best: streak.best })}
      </span>
      {freeze && <span className="chip chip-green">{freeze}</span>}
    </p>
  )
}
