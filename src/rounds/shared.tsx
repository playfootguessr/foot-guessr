import { ltr, t } from '../lib/i18n'
import { asset } from '../lib/asset'
import { type ReactNode, useEffect, useState } from 'react'
import { useRoundTimer } from '../timer'
import type { Match, MatchImage } from '../types'
import { Confetti, CountUp, scoreColor, verdict } from '../ui'
import { lockInFeedback } from '../lib/feedback'

export const matchTitle = (m: Match) => ltr(`${m.home} v ${m.away}`)

export const matchResult = (m: Match) => {
  const pens = m.penalties ? ` (${m.penalties.home}-${m.penalties.away} pens)` : ''
  const aet = m.afterExtraTime && !m.penalties ? ' aet' : ''
  return ltr(`${m.home} ${m.score.home}-${m.score.away} ${m.away}${aet}${pens}`)
}

export const matchContext = (m: Match) => ltr(`${m.competition} ${m.stage}, ${m.year}`)

export function RoundHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-4 animate-rise">
      <h2 className="eyebrow">{title}</h2>
      {children && <div className="mt-1 text-lg font-semibold leading-snug">{children}</div>}
    </header>
  )
}

export const buttonClass = 'btn btn-primary'
export const ghostClass = 'btn btn-ghost'

/** The round's photo, without caption (the caption can give the answer away). */
export function RoundPhoto({ image }: { image?: MatchImage }) {
  if (!image) return null
  return (
    <div className="card mb-4 h-60 animate-rise md:h-80 lg:h-96 overflow-hidden p-0">
      <img
        src={asset(image.file)}
        alt={t('Photo to identify')}
        className="h-full w-full animate-kenburns object-cover"
      />
    </div>
  )
}

/** Author, licence and source link: required on every reveal that used a photo. */
export function PhotoCredit({ image }: { image: Pick<MatchImage, 'author' | 'license' | 'licenseUrl' | 'sourceUrl' | 'caption'> }) {
  return (
    <figure className="data-text rounded-xl bg-black/20 p-3 text-xs text-white/60">
      {image.caption && <figcaption className="mb-1 text-sm text-white/85">{image.caption}</figcaption>}
      Photo: {image.author} ·{' '}
      {image.licenseUrl ? (
        <a className="underline" href={image.licenseUrl} target="_blank" rel="noreferrer">
          {image.license}
        </a>
      ) : (
        image.license
      )}{' '}
      ·{' '}
      <a className="underline" href={image.sourceUrl} target="_blank" rel="noreferrer">
        Wikimedia Commons
      </a>
    </figure>
  )
}

export function Reveal({
  score,
  matches,
  image,
  headline,
  children,
  onContinue,
}: {
  score: number
  matches: Match[]
  image?: MatchImage
  /** One line shown in the collapsed sheet (defaults to the first match's result). */
  headline?: string
  children?: ReactNode
  onContinue: () => void
}) {
  const color = scoreColor(score)
  const timer = useRoundTimer()
  const lock = timer?.lock
  useEffect(() => {
    lock?.(score)
    lockInFeedback(score)
  }, [lock, score])
  const bonus = timer?.locked?.bonus
  const [open, setOpen] = useState(false)
  const line = headline ?? (matches[0] ? matchResult(matches[0]) : null)
  const hasMore = Boolean(children) || matches.length > 0
  // A bottom sheet: the score, the one-line answer and Next are always on screen, so nobody has to scroll
  // past the options to see the result. The long explanation sits behind "Details".
  return (
    <>
      <div aria-hidden className={open ? 'h-[60vh]' : 'h-48'} />
      <section
        className={`fixed inset-x-0 bottom-0 z-30 ${score === 0 ? 'animate-shake' : 'animate-rise'} px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]`}
        aria-live="polite"
      >
        <div
          className="card mx-auto max-w-md space-y-2 p-3 md:max-w-2xl"
          style={{ background: 'rgba(9, 14, 28, 0.97)', boxShadow: '0 -8px 30px rgba(0,0,0,.45)' }}
        >
          {score >= 900 && <Confetti />}
          <div className="flex items-end justify-between">
            <p dir="ltr" className="text-3xl font-extrabold leading-none" style={{ color }}>
              <CountUp to={score} ms={700} />
              <span className="ml-1 text-sm font-medium text-white/50">/ 1000</span>
            </p>
            <p className="animate-pop text-sm font-bold" style={{ color }}>
              {verdict(score)}
            </p>
          </div>
          <div className="score-track">
            <div className="score-fill" style={{ width: `${score / 10}%`, background: color }} />
          </div>
          {timer?.locked && (
            <p className="text-xs font-semibold" style={{ color: bonus ? '#fbbf24' : undefined }}>
              {bonus
                ? t('⚡ Speed bonus +{bonus} · answered in {seconds}s', { bonus, seconds: (timer.locked.elapsedMs / 1000).toFixed(1) })
                : score > 0
                  ? t('⏱ {seconds}s, too slow for a bonus', { seconds: (timer.locked.elapsedMs / 1000).toFixed(1) })
                  : null}
            </p>
          )}
          {line && <p className="data-text line-clamp-2 text-sm font-semibold text-white">{line}</p>}
          {image && <div className="text-[10px] leading-tight text-white/60"><PhotoCredit image={image} /></div>}
          {open && (
            <div className="max-h-[38vh] space-y-2 overflow-y-auto border-t border-white/10 pt-2">
              {children}
              {matches.map((m) => (
                <div key={m.id} className="data-text text-sm text-white/70">
                  <p>
                    {matchContext(m)} · {m.venue}, {m.city}
                  </p>
                  {m.funFact && <p className="mt-1 italic text-white/85">💡 {m.funFact}</p>}
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            {hasMore && (
              <button
                type="button"
                className="min-h-11 rounded-xl border border-white/15 px-4 text-sm font-semibold text-white/80"
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
              >
                {open ? t('Less') : t('Details')}
              </button>
            )}
            <button className={`${buttonClass} flex-1`} onClick={onContinue}>
              {t('Next')}
            </button>
          </div>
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
    <ul className="space-y-2.5 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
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
              <span className="me-2 inline-block w-5 font-bold text-coral-bright">{'ABCD'[i]}</span>
              <bdi dir="ltr">{o.label}</bdi>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
