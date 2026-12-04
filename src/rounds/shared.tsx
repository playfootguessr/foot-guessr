import { ltr, t } from '../lib/i18n'
import { asset } from '../lib/asset'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useRoundTimer } from '../timer'
import type { Match, MatchImage } from '../types'
import { CountUp, scoreColor, verdict } from '../ui'
import { ScoreMoment, Stopwatch } from '../ScoreMoment'
import { lockInFeedback } from '../lib/feedback'
import MatchCard from '../MatchCard'

export const matchTitle = (m: Match) => ltr(`${m.home} v ${m.away}`)

export const matchResult = (m: Match) => {
  const pens = m.penalties ? ` (${m.penalties.home}-${m.penalties.away} pens)` : ''
  const aet = m.afterExtraTime && !m.penalties ? ' aet' : ''
  return ltr(`${m.home} ${m.score.home}-${m.score.away} ${m.away}${aet}${pens}`)
}

export const matchContext = (m: Match) => ltr(`${m.competition} ${m.stage}, ${m.year}`)

/**
 * The round's frame: fills the screen under the timer, so the photo/map can take the leftover height and
 * the actions sit at the bottom. Rounds put RoundHeader, their media and controls inside it.
 */
export function RoundShell({ children }: { children: ReactNode }) {
  return <div className="round-shell animate-rise">{children}</div>
}

/** Title (once) plus one short instruction. Takes keyboard focus when the question appears. */
export function RoundHeader({ title, children }: { title: string; children?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [])
  return (
    <header>
      <h2 ref={ref} tabIndex={-1} className="eyebrow outline-none">
        {title}
      </h2>
      {children && <div className="mt-0.5 text-base font-semibold leading-snug">{children}</div>}
    </header>
  )
}

/** Sticky bottom bar for the primary action. */
export function ActionBar({ children }: { children: ReactNode }) {
  return <div className="action-bar">{children}</div>
}

export const buttonClass = 'btn btn-primary'
export const ghostClass = 'btn btn-ghost'

/** The round's photo, without caption (the caption can give the answer away). Fills leftover height up to a cap. */
export function RoundPhoto({ image }: { image?: MatchImage }) {
  if (!image) return null
  return (
    <div className="card round-photo">
      <img src={asset(image.file)} alt={t('Photo to identify')} className="animate-kenburns" />
    </div>
  )
}

/** Author, licence and source link: required on every reveal that used a photo. */
export function PhotoCredit({
  image,
  compact = false,
}: {
  image: Pick<MatchImage, 'author' | 'license' | 'licenseUrl' | 'sourceUrl' | 'caption'>
  /** Credit only (author, licence, link), without the photo's story caption. */
  compact?: boolean
}) {
  return (
    <figure className="data-text credit-text">
      {!compact && image.caption && <figcaption className="mb-1 text-sm text-white/90">{image.caption}</figcaption>}
      Photo: {image.author} ·{' '}
      {image.licenseUrl ? (
        <a href={image.licenseUrl} target="_blank" rel="noreferrer">
          {image.license}
        </a>
      ) : (
        image.license
      )}{' '}
      ·{' '}
      <a href={image.sourceUrl} target="_blank" rel="noreferrer">
        Wikimedia Commons
      </a>
    </figure>
  )
}

/**
 * The result drawer: sits in the flow at the bottom of the round (so the photo/map shrinks to make room and the
 * options stay visible). Score, answer line and Next are always on screen; Details opens the fun fact and credit.
 */
export function Reveal({
  score,
  matches,
  image,
  headline,
  children,
  team,
  onContinue,
}: {
  score: number
  matches: Match[]
  image?: Parameters<typeof PhotoCredit>[0]['image'] & { file?: string }
  /** One line shown in the collapsed drawer (defaults to the first match's result). */
  headline?: string
  /** Extra explanation, shown under Details. */
  children?: ReactNode
  /** Whose kit colours the perfect-answer confetti uses (defaults to the match winner). */
  team?: string | null
  onContinue: () => void
}) {
  const color = scoreColor(score)
  const timer = useRoundTimer()
  const lock = timer?.lock
  const [open, setOpen] = useState(false)
  const nextRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    lock?.(score)
    lockInFeedback(score)
    nextRef.current?.focus({ preventScroll: true })
  }, [lock, score])
  const bonus = timer?.locked?.bonus
  const line = headline ?? (matches[0] ? matchResult(matches[0]) : null)
  const single = matches.length === 1 ? matches[0] : null
  const hasDetails = !!(children || single || image)
  const scoreLabel = t('Score {score} out of 1000. {verdict}', { score, verdict: verdict(score) })
  return (
    <>
      <ScoreMoment score={score} team={team ?? matches[0]?.winner ?? matches[0]?.home} />
      <section className={`action-bar ${score === 0 ? 'animate-shake' : 'animate-rise'}`} role="status" aria-live="polite" aria-label={scoreLabel}>
        <div className="card space-y-1.5 p-3" style={{ background: 'rgba(9, 14, 28, 0.97)', boxShadow: '0 -8px 30px rgba(0,0,0,.45)' }}>
          <div className="flex items-center gap-3">
            <div className="min-w-0">
              <p dir="ltr" className="flex items-baseline gap-1.5 leading-none">
                <span className="display text-3xl" style={{ color }}>
                  <CountUp to={score} ms={700} />
                </span>
                <span className="text-xs font-medium text-white/60">/ 1000</span>
                <span className="animate-pop text-sm font-bold" style={{ color }}>
                  {verdict(score)}
                </span>
              </p>
              {timer?.locked && (
                <p className="mt-1 text-xs font-semibold" style={{ color: bonus ? '#fbbf24' : 'rgba(255,255,255,.7)' }}>
                  {bonus
                    ? <><Stopwatch />{t('Speed bonus +{bonus} · answered in {seconds}s', { bonus, seconds: (timer.locked.elapsedMs / 1000).toFixed(1) })}</>
                    : score > 0
                      ? t('⏱ {seconds}s, too slow for a bonus', { seconds: (timer.locked.elapsedMs / 1000).toFixed(1) })
                      : null}
                </p>
              )}
            </div>
            <button ref={nextRef} className={`${buttonClass} ms-auto !w-auto min-w-28 shrink-0 !px-5 !py-2.5`} onClick={onContinue}>
              {t('Next')}
            </button>
          </div>
          <div className="flex items-center gap-2">
            {line && (
              <p className={`data-text min-w-0 flex-1 text-sm font-bold ${open ? '' : 'line-clamp-2'}`} style={{ color: '#34d399' }}>
                {line}
              </p>
            )}
            {hasDetails && (
              <button
                type="button"
                aria-expanded={open}
                aria-label={t('Details')}
                title={t('Details')}
                onClick={() => setOpen((v) => !v)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-bold"
              >
                <span aria-hidden="true">{open ? '▾' : 'ⓘ'}</span>
              </button>
            )}
          </div>
          {open && (
            <div className="max-h-[32vh] space-y-2 overflow-y-auto text-sm text-white/85">
              {children}
              {single && <MatchCard match={single} image={image?.file ? { file: image.file } : null} />}
              {image && <PhotoCredit image={image} />}
            </div>
          )}
        </div>
      </section>
    </>
  )
}

export function ChoiceList({
  options,
  correct,
  picked,
  onPick,
}: {
  options: { value: string; label: string }[]
  correct: string
  picked: string | null
  onPick: (value: string) => void
}) {
  const done = picked !== null
  return (
    <ul className="choice-grid">
      {options.map((o, i) => {
        const state = !done
          ? ''
          : o.value === correct
            ? 'choice-correct'
            : o.value === picked
              ? 'choice-wrong'
              : 'choice-dim'
        return (
          <li key={o.value} className="animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
            <button disabled={done} onClick={() => onPick(o.value)} className={`choice ${state}`}>
              <span className="me-2 inline-block w-4 shrink-0 font-bold text-grass-bright">{'ABCD'[i]}</span>
              <bdi dir="ltr" className="min-w-0">{o.label}</bdi>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
