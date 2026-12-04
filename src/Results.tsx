import { getLang, t } from './lib/i18n'
import { useEffect, useState } from 'react'
import { track } from './lib/analytics'
import { challengeText } from './lib/challenge'
import { copy } from './copy'
import { getMatch } from './lib/data'
import { ROUND_LABELS } from './lib/practice'
import type { DayResult, StreakState } from './lib/progress'
import { DAILY_BADGES } from './lib/badges'
import { celebrateFeedback, streakFeedback } from './lib/feedback'
import { CARD_H, CARD_W, drawSummaryCard, saveCardImage } from './lib/shareCard'
import { CompetitionIcon } from './Trophies'
import { shareText, squareFor } from './lib/share'
import { MAX_ROUND_POINTS } from './lib/timing'
import { formatCountdown, msUntilNextDaily, rankFor } from './lib/rank'
import { buttonClass, ghostClass, matchContext, matchResult } from './rounds/shared'
import { Confetti, CountUp, scoreColor, StreakPill } from './ui'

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
  newBadges = [],
  onHome,
  onPractice,
  onStats,
}: {
  dayNo: number
  result: DayResult
  streak: StreakState
  /** Highest total on any other day (0 on the first game). */
  previousBest: number
  /** Daily badges earned by this game (ids from DAILY_BADGES). */
  newBadges?: string[]
  onHome: () => void
  onPractice: () => void
  onStats: () => void
}) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle')
  // A new badge gets the fanfare, otherwise a streak of two days or more gets the chime. Silent unless sound is on.
  const hasBadge = newBadges.length > 0
  useEffect(() => {
    if (hasBadge) celebrateFeedback()
    else if (streak.current >= 2) streakFeedback()
    // once, when the results first appear
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const max = result.rounds.length * MAX_ROUND_POINTS
  const bonusTotal = result.rounds.reduce((s, r) => s + (r.bonus ?? 0), 0)
  const url = window.location.origin + window.location.pathname
  const text = shareText(dayNo, result.total, result.rounds.map((r) => r.score), url, MAX_ROUND_POINTS, streak.current)
  const rank = rankFor(result.total, max)
  const newBest = result.total > previousBest
  const [challenged, setChallenged] = useState<'idle' | 'ok' | 'fail'>('idle')
  const [image, setImage] = useState<'idle' | 'busy' | 'ok' | 'fail'>('idle')
  const saveImage = async () => {
    setImage('busy')
    try {
      await document.fonts?.load('800 40px "Barlow Condensed"')
      await document.fonts?.load('700 30px "Poppins"')
      await document.fonts?.load('800 40px "Noto Kufi Arabic"')
      const canvas = document.createElement('canvas')
      canvas.width = CARD_W
      canvas.height = CARD_H
      drawSummaryCard(canvas, {
        title: `#${dayNo}`,
        total: result.total,
        max,
        outOf: t('out of {max}', { max: max.toLocaleString('en-US') }),
        rank: `${rank.icon} ${t(rank.title)}`,
        streak: streak.current >= 2 ? t('🔥 {streak}-day streak', { streak: streak.current }) : '',
        rounds: result.rounds.map((r) => ({ label: t(ROUND_LABELS[r.type]), score: r.score, bonus: r.bonus ?? 0 })),
        footer: window.location.host + window.location.pathname.replace(/\/$/, ''),
        rtl: getLang() === 'ar',
      })
      const done = await saveCardImage(canvas, `football-guessr-${dayNo}.png`)
      setImage(done === 'failed' ? 'fail' : 'ok')
    } catch {
      setImage('fail')
    }
  }

  return (
    <div className="space-y-4">
      {result.total >= max * 0.7 && <Confetti count={60} />}
      <div className="card animate-rise p-5 text-center">
        <h1 ref={(el) => el?.focus({ preventScroll: true })} tabIndex={-1} className="eyebrow outline-none">
          Football Guessr #{dayNo}
        </h1>
        <p className="glow-number display mt-1 text-8xl">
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
        <StreakPill streak={streak} className="mt-3 justify-center" />
        {newBadges.length > 0 && (
          <p className="mt-3 flex flex-wrap justify-center gap-2" role="status">
            {newBadges.map((id) => {
              const b = DAILY_BADGES.find((x) => x.id === id)
              return b ? (
                <span key={id} className="badge badge-gold animate-pop">
                  {b.icon} {t('New badge: {badge}', { badge: t(b.label) })}
                </span>
              ) : null
            })}
          </p>
        )}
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

      <button className={ghostClass} onClick={saveImage} disabled={image === 'busy'}>
        {image === 'ok' ? t('✓ Image ready') : image === 'fail' ? t('Could not make the image') : t('🖼️ Save as image')}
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
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-bold text-grass-bright">
                  {match && <CompetitionIcon competition={match.competition} size={20} />}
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
        <button className={`${ghostClass} !px-2 !text-base`} onClick={onStats}>
          {t('My stats')}
        </button>
        <button className={`${ghostClass} !px-2 !text-base`} onClick={onPractice}>
          {t('Practice')}
        </button>
        <button className={`${ghostClass} !px-2 !text-base`} onClick={onHome}>
          {t('Home')}
        </button>
      </div>
    </div>
  )
}
