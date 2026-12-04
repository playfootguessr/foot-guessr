import { t } from './lib/i18n'
import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { tickFeedback } from './lib/feedback'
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

function TimerBar({ limitMs, startedAt, locked }: { limitMs: number; startedAt: number | null; locked: Locked | null }) {
  const [now, setNow] = useState(startedAt ?? 0)
  useEffect(() => {
    if (locked || startedAt === null) return
    const id = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(id)
  }, [locked, startedAt])
  const elapsed = locked ? locked.elapsedMs : startedAt === null ? 0 : Math.max(0, now - startedAt)
  const left = Math.max(0, 1 - elapsed / limitMs)
  const secondsLeft = Math.ceil((limitMs - elapsed) / 1000)
  const ticking = !locked && startedAt !== null && secondsLeft >= 1 && secondsLeft <= 5
  useEffect(() => {
    if (ticking) tickFeedback(secondsLeft)
  }, [ticking, secondsLeft])
  const color = left > 0.5 ? '#34d399' : left > 0.2 ? '#fbbf24' : '#db5049'
  return (
    <div className="flex items-center gap-3" role="timer" aria-label={t('Time for this question')}>
      <span dir="ltr" className={`w-14 text-sm font-bold tabular-nums ${!locked && limitMs - elapsed <= 5000 ? 'animate-pulse' : ''}`} style={{ color }}>
        {locked ? '⏱' : '⚡'} {locked ? (elapsed / 1000).toFixed(1) : Math.ceil((limitMs - elapsed) / 1000)}s
      </span>
      {/* One composited animation drains the bar smoothly; React only re-renders the seconds. */}
      <div className="score-track flex-1">
        {locked || startedAt === null ? (
          <div className="timer-fill" style={{ transform: `scaleX(${left})`, background: color }} />
        ) : (
          <div key={startedAt} className="timer-fill timer-draining" style={{ animationDuration: `${limitMs}ms` }} />
        )}
      </div>
    </div>
  )
}

/** Resolves once every image has loaded (or failed, or 4 s have passed, so a broken photo never freezes the clock). */
function whenLoaded(files: string[], cb: () => void): () => void {
  let live = true
  let left = files.length
  const done = () => {
    if (live) cb()
    live = false
  }
  const timeout = setTimeout(done, 4000)
  for (const f of files) {
    const img = new Image()
    const one = () => {
      if (--left <= 0) done()
    }
    img.onload = one
    img.onerror = one
    img.src = f
    if (img.complete) one()
  }
  return () => {
    live = false
    clearTimeout(timeout)
  }
}

/**
 * Wraps one question with a countdown. The clock starts when the question appears and stops when the
 * reveal mounts (the answer is locked). With `waitFor` (photo URLs) the clock waits until they are loaded, so
 * slow networks do not eat the player's time. The speed bonus is added to the result passed to `onComplete`.
 * Key it by question so every question gets a fresh clock.
 */
export function TimedRound({
  limitMs,
  onComplete,
  children,
  waitFor = [],
}: {
  waitFor?: string[]
  limitMs: number | null
  onComplete: (r: RoundResult) => void
  children: (done: (r: RoundResult) => void) => ReactNode
}) {
  const key = waitFor.join('|')
  const [startedAt, setStartedAt] = useState<number | null>(() => (waitFor.length === 0 ? Date.now() : null))
  useEffect(() => {
    if (!key) return
    return whenLoaded(key.split('|'), () => setStartedAt((cur) => cur ?? Date.now()))
  }, [key])
  const [locked, setLocked] = useState<Locked | null>(null)

  const lock = useCallback(
    (score: number) => {
      if (limitMs === null) return
      setLocked((cur) => {
        if (cur) return cur
        const elapsedMs = startedAt === null ? 0 : Date.now() - startedAt
        return { elapsedMs, bonus: timeBonus(score, elapsedMs, limitMs) }
      })
    },
    [limitMs, startedAt],
  )
  const value = useMemo(() => (limitMs === null ? null : { limitMs, lock, locked }), [limitMs, lock, locked])

  return (
    <TimerContext.Provider value={value}>
      <div className="fill gap-2">
        {limitMs !== null && <TimerBar limitMs={limitMs} startedAt={startedAt} locked={locked} />}
        {children((r) => onComplete({ ...r, bonus: locked?.bonus ?? 0 }))}
      </div>
    </TimerContext.Provider>
  )
}