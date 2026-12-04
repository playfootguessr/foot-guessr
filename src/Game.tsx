import { t } from './lib/i18n'
import { asset } from './lib/asset'
import { Suspense, useEffect, useState } from 'react'
import { contextImage } from './lib/daily'
import { getImage, getMatch, images as allImages, matches as allMatches } from './lib/data'
import { loadMapYear, roundComponents } from './rounds/registry'
import type { Question, RoundResult } from './types'
import { limitMs, roundPoints } from './lib/timing'
import { TimedRound } from './timer'
import { scoreColor } from './ui'
import { hotStreak } from './lib/rank'

/** Warms the browser cache with the photos a question will show. */
function preloadImages(q: Question | undefined) {
  if (!q) return
  const match = getMatch((q.matchIds ?? [q.matchId])[0])
  const files = [q.imageId ? getImage(q.imageId)?.file : undefined, contextImage(q.type, match, allImages)?.file]
  for (const f of files) if (f) new Image().src = asset(f)
}

/** Renders one question with the right round component. Key it by round index. */
export function RoundHost({ question, onComplete }: { question: Question; onComplete: (r: RoundResult) => void }) {
  const Round = roundComponents[question.type]
  const matches = (question.matchIds ?? [question.matchId]).map(getMatch)
  const image = question.imageId ? getImage(question.imageId) : undefined
  // Text rounds get a harmless photo of the match, with its credit shown right on it.
  const context = contextImage(question.type, matches[0], allImages)
  // The clock waits for the photos, so a slow connection does not cost the player time.
  const waitFor = [image?.file, context?.file].filter((f): f is string => !!f).map(asset)
  return (
    <div className="fill animate-slide gap-2">
      {context && (
        <figure className="card relative h-16 shrink-0 animate-rise overflow-hidden p-0 md:h-28">
          <img src={asset(context.file)} alt={t('The match venue')} className="h-full w-full object-cover" />
          <figcaption className="data-text credit-text absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-3 pt-3">
            Photo: {context.author} ·{' '}
            <a href={context.sourceUrl} target="_blank" rel="noreferrer">
              {context.license}, Wikimedia Commons
            </a>
          </figcaption>
        </figure>
      )}
      <TimedRound limitMs={limitMs(question.type)} onComplete={onComplete} waitFor={waitFor}>
        {(done) => (
          <Suspense fallback={<p className="py-10 text-center text-white/65">{t('Loading…')}</p>}>
            <Round question={question} matches={matches} image={image} allMatches={allMatches} onComplete={done} />
          </Suspense>
        )}
      </TimedRound>
    </div>
  )
}

/** Round progress: one bar per round (coloured by score once played) plus a points pill. */
export function ProgressBar({ total, scores, totalPoints, label, action }: { total: number; scores: number[]; totalPoints?: number; label?: string; action?: React.ReactNode }) {
  const points = totalPoints ?? scores.reduce((s, n) => s + n, 0)
  const hot = hotStreak(scores)
  return (
    <div className="flex items-center gap-3">
      {label && <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-white/70">{label}</span>}
      {action}
      <div className="flex flex-1 gap-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={scores.length}>
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className="round-dot"
            style={i < scores.length ? { background: scoreColor(scores[i]) } : i === scores.length ? { background: 'rgba(255,255,255,0.4)' } : undefined}
          />
        ))}
      </div>
      {hot >= 2 && (
        <span key={hot} role="status" className="animate-streak rounded-full bg-gold/15 px-2.5 py-1 text-sm font-bold text-gold">
          {t('🔥 {n} in a row', { n: hot })}
        </span>
      )}
      <span dir="ltr" className="card px-3 py-1 text-sm font-bold">
        <span className="text-gold">★</span> {points.toLocaleString('en-US')}
      </span>
    </div>
  )
}

/** A fixed set of questions (the daily game). `initial` are rounds already answered (resumed after a reload). */
export default function Game({
  questions,
  onFinish,
  initial = [],
  onProgress,
}: {
  questions: Question[]
  onFinish: (results: RoundResult[]) => void
  initial?: RoundResult[]
  onProgress?: (results: RoundResult[]) => void
}) {
  const [index, setIndex] = useState(initial.length)
  const [results, setResults] = useState<RoundResult[]>(initial)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [index])
  // While the player answers this round, fetch the next round's photo and, if a map round is coming, its code.
  useEffect(() => {
    preloadImages(questions[index + 1])
    if (questions.some((q, i) => i > index && q.type === 'map-year')) void loadMapYear()
  }, [questions, index])

  const complete = (r: RoundResult) => {
    const next = [...results, r]
    if (index + 1 >= questions.length) onFinish(next)
    else {
      setResults(next)
      setIndex(index + 1)
      onProgress?.(next)
    }
  }

  return (
    <div className="fill gap-2">
      <ProgressBar
        total={questions.length}
        scores={results.map((r) => r.score)}
        totalPoints={results.reduce((s, r) => s + roundPoints(r), 0)}
        label={t('Round {n} of {total}', { n: index + 1, total: questions.length })}
      />
      <RoundHost key={index} question={questions[index]} onComplete={complete} />
    </div>
  )
}
