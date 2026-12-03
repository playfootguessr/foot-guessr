import { useEffect, useState } from 'react'
import { t } from './lib/i18n'

/** True when the visitor asked their system for less motion. */
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Seconds until the next local midnight, when the daily changes. */
function secondsToMidnight(now = new Date()): number {
  const next = new Date(now)
  next.setHours(24, 0, 0, 0)
  return Math.max(0, Math.round((next.getTime() - now.getTime()) / 1000))
}

const two = (n: number) => String(n).padStart(2, '0')

/** Ticking clock to the next daily. Shown under the tagline so the page is never still. */
export function NextDaily({ played }: { played: boolean }) {
  const [left, setLeft] = useState(secondsToMidnight)
  useEffect(() => {
    const id = setInterval(() => setLeft(secondsToMidnight()), 1000)
    return () => clearInterval(id)
  }, [])
  const clock = `${two(Math.floor(left / 3600))}:${two(Math.floor((left % 3600) / 60))}:${two(left % 60)}`
  return (
    <p className="mt-3 flex items-center gap-2 text-sm text-white/70" aria-live="off">
      <span className="relative inline-flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral opacity-70" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-coral" />
      </span>
      <span>{played ? t('Next daily in') : t('Today’s daily ends in')}</span>
      <span dir="ltr" className="font-mono font-bold tabular-nums text-white">
        {clock}
      </span>
    </p>
  )
}

const LINES = ['5 rounds, one new game every day', 'Beat the clock for a speed bonus', 'Same questions for everyone today', 'Challenge a friend with one link']

/** One short line that swaps every few seconds. */
export function RotatingLine() {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (calm()) return
    const id = setInterval(() => setI((n) => (n + 1) % LINES.length), 3600)
    return () => clearInterval(id)
  }, [])
  return (
    <p key={i} className="mt-2 min-h-6 animate-rise text-sm font-semibold text-gold/90">
      {t(LINES[i])}
    </p>
  )
}

/** A number that counts up from zero when it first appears. */
export function CountUp({ to, ms = 1100 }: { to: number; ms?: number }) {
  const [v, setV] = useState(calm() ? to : 0)
  useEffect(() => {
    if (calm()) return
    const t0 = performance.now()
    let raf = 0
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms)
      setV(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return <>{v.toLocaleString('en-US')}</>
}

/** Small row of facts about the game, counting up on load. */
export function Facts({ items }: { items: { n: number; label: string }[] }) {
  return (
    <div className="mt-4 hidden grid-cols-3 gap-2 lg:grid">
      {items.map((f, i) => (
        <div key={f.label} className="card animate-rise px-2 py-2 text-center" style={{ animationDelay: `${i * 90}ms` }}>
          <p className="text-xl font-bold leading-none text-white lg:text-2xl">
            <CountUp to={f.n} />
          </p>
          <p className="mt-1 text-[11px] leading-tight text-white/60">{t(f.label)}</p>
        </div>
      ))}
    </div>
  )
}
