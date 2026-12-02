import { t } from './lib/i18n'
import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { timeBonus } from './lib/timing'
import type { RoundResult } from './types'

type Locked = { elapsedMs: number; bonus: number }

type TimerState = {
  limitMs: number
  /** Called by the reveal when the answer is locked in; stops the clock and works out the bonus. */
  lock: (score: number) => void
  locked: Locked | null
}

const TimerContext = createContext<TimerState | null>(null)

/** The running round's timer, or null when the round has no clock. */
export const useRoundTimer = () => useContext(TimerContext)

function TimerBar({ limitMs, startedAt, locked }: { limitMs: number; startedAt: number; locked: Locked | null }) {
  const [now, setNow] = useState(startedAt)
  useEffect(() => {
    if (locked) return
    const id = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(id)
  }, [locked])
  const elapsed = locked ? locked.elapsedMs : Math.max(0, now - startedAt)
  const left = Math.max(0, 1 - elapsed / limitMs)
  const color = left > 0.5 ? '#34d399' : left > 0.2 ? '#fbbf24' : '#db5049'
  return (
    <div className="mb-4 flex items-center gap-3" role="timer" aria-label={t('Time for this question')}>
      <span dir="ltr" className={`w-14 text-sm font-bold tabular-nums ${!locked && limitMs - elapsed <= 5000 ? 'animate-pulse' : ''}`} style={{ color }}>
        {locked ? '⏱' : '⚡'} {locked ? (elapsed / 1000).toFixed(1) : Math.ceil((limitMs - elapsed) / 1000)}s
      </span>
      <div className="score-track flex-1">
        <div className="score-fill" style={{ width: `${left * 100}%`, background: color, transition: locked ? 'none' : 'width 0.1s linear' }} />
      </div>
    </div>
  )
}

/**
 * Wraps one question with a countdown. The clock starts when the question appears and stops when the
 * reveal mounts (the answer is locked). The speed bonus is added to the result passed to `onComplete`.
 * Key it by question so every question gets a fresh clock.
 */
export function TimedRound({
  limitMs,
  onComplete,
  children,
}: {
  limitMs: number | null
  onComplete: (r: RoundResult) => void
  children: (done: (r: RoundResult) => void) => ReactNode
}) {
  const [startedAt] = useState(() => Date.now())
  const [locked, setLocked] = useState<Locked | null>(null)

  const lock = useCallback(
    (score: number) => {
      if (limitMs === null) return
      setLocked((cur) => {
        if (cur) return cur
        const elapsedMs = Date.now() - startedAt
        return { elapsedMs, bonus: timeBonus(score, elapsedMs, limitMs) }
      })
    },
    [limitMs, startedAt],
  )
  const value = useMemo(() => (limitMs === null ? null : { limitMs, lock, locked }), [limitMs, lock, locked])

  return (
    <TimerContext.Provider value={value}>
      {limitMs !== null && <TimerBar limitMs={limitMs} startedAt={startedAt} locked={locked} />}
      {children((r) => onComplete({ ...r, bonus: locked?.bonus ?? 0 }))}
    </TimerContext.Provider>
  )
}