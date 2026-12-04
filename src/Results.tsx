import { t } from './lib/i18n'
import { useEffect, useState } from 'react'
import { track } from './lib/analytics'
import { challengeText } from './lib/challenge'
import { copy } from './copy'
import { getMatch } from './lib/data'
import { ROUND_LABELS } from './lib/practice'
import type { DayResult } from './lib/progress'
import { shareText, squareFor } from './lib/share'
import { MAX_ROUND_POINTS } from './lib/timing'
import { formatCountdown, msUntilNextDaily, rankFor } from './lib/rank'
import { buttonClass, ghostClass, matchContext, matchResult } from './rounds/shared'
import { Confetti, CountUp, scoreColor } from './ui'

/** Time left until the next daily appears (local midnight), ticking every second. */
function NextDaily() {
  const [ms, setMs] = useState(() => msUntilNextDaily(new Date()))
  useEffect(() => {
    const id = setInterval(() => setMs(msUntilNextDaily(new Date())), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <p className="mt-3 text-sm text-white/70">
      {t('Next daily in {time}', { time: formatCountdown(ms) })}
    </p>
  )
}

export default function Results({
  dayNo,
  result,
  streak,
  previousBest,
  onHome,
  onPractice,
}: {
  dayNo: number
  result: DayResult
  streak: { current: number; best: number }
  /** Highest total on any other day (0 on the first game). */
  previousBest: number
  onHome: () => void
  onPractice: () => void
}) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle')
  const max = result.rounds.length * MAX_ROUND_POINTS
  const bonusTotal = result.rounds.reduce((s, r) => s + (r.bonus ?? 0), 0)
  const url = window.location.origin + window.location.pathname
  const text = shareText(dayNo, result.total, result.rounds.map((r) => r.score), url, MAX_ROUND_POINTS, streak.current)
  const rank = rankFor(result.total, max)
  const newBest = result.total > previousBest
  const [challenged, setChallenged] = useState<'idle' | 'ok' | 'fail'>('idle')

  return (
    <div className="space-y-4">
      {result.total >= max * 0.7 && <Confetti count={60} />}
      <div className="card animate-rise p-5 text-center">
        <h1 ref={(el) => el?.focus({ preventScroll: true })} tabIndex={-1} className="eyebrow outline-none">
          Football Guessr #{dayNo}
        </h1>
        <p className="glow-number mt-1 text-6xl font-extrabold">
          <CountUp to={result.total} ms={1200} />
        </p>
        <p className="text-white/65">{t('out of {max}', { max: max.toLocaleString('en-US') })}</p>
        <p className="animate-pop mt-2 text-lg font-extrabold text-gold" style={{ animationDelay: '900ms' }}>
          {rank.icon} {t(rank.title)}
        </p>
        <p className="mt-1 text-sm font-semibold" style={{ color: newBest && previousBest > 0 ? '#22c55e' : undefined }}>
          {newBest
            ? previousBest > 0
              ? t('🎉 New personal best! Previous: {best}', { best: previousBest.toLocaleString('en-US') })
              : t('Your first score is your personal best so far')
            : t('Personal best: {best}', { best: previousBest.toLocaleString('en-US') })}
        </p>
        {bonusTotal > 0 && <p className="mt-1 text-sm font-semibold text-gold">{t('⚡ includes +{bonus} speed bonus', { bonus: bonusTotal })}</p>}
        <p className="mt-3 flex justify-center gap-2 text-3xl" aria-label={t('Round results')}>
          {result.rounds.map((r, i) => (
            <span key={i} className="animate-pop" style={{ animationDelay: `${300 + i * 130}ms` }}>
              {squareFor(r.score)}
            </span>
          ))}
        </p>
        <p className="mt-3 inline-block rounded-full bg-gold/15 px-3 py-1 text-sm font-semibold text-gold">
          {t('🔥 {current}-day streak · best {best}', streak)}
        </p>
        <NextDaily />
      </div>

      <button
        className={buttonClass}
        onClick={async () => {
          track('share-clicked')
          setCopied((await copy(text)) ? 'ok' : 'fail')
        }}
      >
        {copied === 'ok' ? t('✓ Copied! Paste it in WhatsApp') : copied === 'fail' ? t('Could not copy') : t('Share result')}
      </button>
      <button
        className={ghostClass}
        onClick={async () => {
          track('challenge-clicked')
          setChallenged((await copy(challengeText({ dayNo, total: result.total }, url))) ? 'ok' : 'fail')
        }}
      >
        {challenged === 'ok' ? t('✓ Challenge copied! Send it to a friend') : challenged === 'fail' ? t('Could not copy') : t('⚔️ Challenge a friend')}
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
              style={{ animationDelay: `${200 + i * 90}ms`, borderInlineStart: `4px solid ${scoreColor(r.score)}` }}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-bold text-coral-bright">
                  {squareFor(r.score)} {t(ROUND_LABELS[r.type])}
                </span>
                <span className="text-lg font-extrabold" style={{ color: scoreColor(r.score) }}>
                  {r.score}
                  {(r.bonus ?? 0) > 0 && <span className="ms-1.5 text-xs font-bold text-gold">⚡+{r.bonus}</span>}
                </span>
              </div>
              {match && (
                <div className="data-text">
                  <p className="mt-1 text-sm font-semibold">{matchResult(match)}</p>
                  <p className="text-xs text-white/55">
                    {matchContext(match)}
                  </p>
                  {match.funFact && <p className="mt-1.5 text-sm italic text-white/80">💡 {match.funFact}</p>}
                </div>
              )}
            </li>
          )
        })}
      </ol>

      <div className="flex gap-3">
        <button className={ghostClass} onClick={onPractice}>
          {t('Practice')}
        </button>
        <button className={ghostClass} onClick={onHome}>
          {t('Home')}
        </button>
      </div>
    </div>
  )
}
