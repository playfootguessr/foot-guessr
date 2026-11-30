import { useState } from 'react'
import { track } from './lib/analytics'
import { challengeText } from './lib/challenge'
import { getMatch } from './lib/data'
import { ROUND_LABELS } from './lib/practice'
import type { DayResult } from './lib/progress'
import { shareText, squareFor } from './lib/share'
import { MAX_ROUND_POINTS } from './lib/timing'
import { buttonClass, ghostClass, matchResult } from './rounds/shared'
import { Confetti, CountUp, scoreColor } from './ui'

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Clipboard API blocked (http, old browser): fall back to a temporary textarea.
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

export default function Results({
  dayNo,
  result,
  streak,
  onHome,
  onPractice,
}: {
  dayNo: number
  result: DayResult
  streak: { current: number; best: number }
  onHome: () => void
  onPractice: () => void
}) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle')
  const max = result.rounds.length * MAX_ROUND_POINTS
  const bonusTotal = result.rounds.reduce((s, r) => s + (r.bonus ?? 0), 0)
  const url = window.location.origin + window.location.pathname
  const text = shareText(dayNo, result.total, result.rounds.map((r) => r.score), url, MAX_ROUND_POINTS, streak.current)
  const [challenged, setChallenged] = useState<'idle' | 'ok' | 'fail'>('idle')

  return (
    <div className="space-y-4">
      {result.total >= max * 0.7 && <Confetti count={60} />}
      <div className="card animate-rise p-5 text-center">
        <p className="eyebrow">Football Guessr #{dayNo}</p>
        <p className="glow-number mt-1 text-6xl font-extrabold">
          <CountUp to={result.total} ms={1200} />
        </p>
        <p className="text-white/50">out of {max.toLocaleString('en-US')}</p>
        {bonusTotal > 0 && <p className="mt-1 text-sm font-semibold text-gold">⚡ includes +{bonusTotal} speed bonus</p>}
        <p className="mt-3 flex justify-center gap-2 text-3xl" aria-label="Round results">
          {result.rounds.map((r, i) => (
            <span key={i} className="animate-pop" style={{ animationDelay: `${300 + i * 130}ms` }}>
              {squareFor(r.score)}
            </span>
          ))}
        </p>
        <p className="mt-3 inline-block rounded-full bg-gold/15 px-3 py-1 text-sm font-semibold text-gold">
          🔥 {streak.current}-day streak · best {streak.best}
        </p>
      </div>

      <button
        className={buttonClass}
        onClick={async () => {
          track('share-clicked')
          setCopied((await copy(text)) ? 'ok' : 'fail')
        }}
      >
        {copied === 'ok' ? '✓ Copied! Paste it in WhatsApp' : copied === 'fail' ? 'Could not copy' : 'Share result'}
      </button>
      <button
        className={ghostClass}
        onClick={async () => {
          track('challenge-clicked')
          setChallenged((await copy(challengeText({ dayNo, total: result.total }, url))) ? 'ok' : 'fail')
        }}
      >
        {challenged === 'ok' ? '✓ Challenge copied! Send it to a friend' : challenged === 'fail' ? 'Could not copy' : '⚔️ Challenge a friend'}
      </button>

      <ol className="space-y-3">
        {result.rounds.map((r, i) => {
          let match
          try {
            match = getMatch(r.matchId)
          } catch {
            match = undefined
          }
          return (
            <li
              key={i}
              className="card animate-rise p-4"
              style={{ animationDelay: `${200 + i * 90}ms`, borderLeft: `4px solid ${scoreColor(r.score)}` }}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-bold text-coral-bright">
                  {squareFor(r.score)} {ROUND_LABELS[r.type]}
                </span>
                <span className="text-lg font-extrabold" style={{ color: scoreColor(r.score) }}>
                  {r.score}
                  {(r.bonus ?? 0) > 0 && <span className="ml-1.5 text-xs font-bold text-gold">⚡+{r.bonus}</span>}
                </span>
              </div>
              {match && (
                <>
                  <p className="mt-1 text-sm font-semibold">{matchResult(match)}</p>
                  <p className="text-xs text-white/55">
                    {match.competition} {match.stage}, {match.year}
                  </p>
                  {match.funFact && <p className="mt-1.5 text-sm italic text-white/80">💡 {match.funFact}</p>}
                </>
              )}
            </li>
          )
        })}
      </ol>

      <div className="flex gap-3">
        <button className={ghostClass} onClick={onPractice}>
          Practice
        </button>
        <button className={ghostClass} onClick={onHome}>
          Home
        </button>
      </div>
    </div>
  )
}
