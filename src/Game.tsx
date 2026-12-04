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
import { ROUND_LABELS } from './lib/practice'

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
  // Text rounds get a harmless photo of the match, with its credit shown right under it.
  const context = contextImage(question.type, matches[0], allImages)
  return (
    <div className="animate-slide">
      <p className="mb-3 text-xs font-bold uppercase tracking-widest text-coral-bright">{t(ROUND_LABELS[question.type])}</p>
      {context && (
        <figure className="card mb-4 animate-rise overflow-hidden p-0">
          <img src={asset(context.file)} alt={t('The match venue')} className="h-40 w-full object-cover md:h-56" />
          <figcaption className="px-3 py-1.5 text-[11px] text-white/70">
            Photo: {context.author} ·{' '}
            <a className="underline" href={context.sourceUrl} target="_blank" rel="noreferrer">
              {context.license}, Wikimedia Commons
            </a>
          </figcaption>
        </figure>
      )}
      <TimedRound limitMs={limitMs(question.type)} onComplete={onComplete}>
        {(done) => (
          <Suspense fallback={<p className="py-10 text-center text-white/65">{t('Loading…')}</p>}>
            <Round
              question={question}
              matches={matches}
              image={question.imageId ? getImage(question.imageId) : undefined}
              allMatches={allMatches}
              onComplete={done}
            />
          </Suspense>
        )}
      </TimedRound>
    </div>
  )
}

/** Round progress: one bar per round (coloured by score once played) plus a points pill. */
export function ProgressBar({ total, scores, totalPoints }: { total: number; scores: number[]; totalPoints?: number }) {
  const points = totalPoints ?? scores.reduce((s, n) => s + n, 0)
  const hot = hotStreak(scores)
  return (
    <div className="mb-5 flex items-center gap-3">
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

/** A fixed set of questions (the daily game). */
export default function Game({
  questions,
  onFinish,
}: {
  questions: Question[]
  onFinish: (results: RoundResult[]) => void
}) {
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<RoundResult[]>([])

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
    }
  }

  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-white/50">
        {t('Round {n} of {total}', { n: index + 1, total: questions.length })}
      </p>
      <ProgressBar
        total={questions.length}
        scores={results.map((r) => r.score)}
        totalPoints={results.reduce((s, r) => s + roundPoints(r), 0)}
      />
      <RoundHost key={index} question={questions[index]} onComplete={complete} />
    </div>
  )
}
