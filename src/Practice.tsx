import { t } from './lib/i18n'
import { useMemo, useRef, useState } from 'react'
import { ProgressBar, RoundHost } from './Game'
import { ALL_ROUND_TYPES } from './lib/daily'
import { images, matches } from './lib/data'
import { DIFFICULTIES, type Difficulty } from './lib/difficulty'
import { ROUND_LABELS, competitionGroups, practiceQuestion } from './lib/practice'
import { createRng } from './lib/rng'
import { roundPoints } from './lib/timing'
import { buttonClass, ghostClass } from './rounds/shared'
import { Toggle } from './ui'
import type { Question, RoundType } from './types'

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export default function Practice({ onExit, difficulty }: { onExit: () => void; difficulty: Difficulty }) {
  const groups = useMemo(() => competitionGroups(matches), [])
  const [competitions, setCompetitions] = useState<string[]>([])
  const [types, setTypes] = useState<RoundType[]>([])
  const [featuredClubs, setFeaturedClubs] = useState(false)
  const [recent, setRecent] = useState(false)
  const [hot, setHot] = useState(false)
  const [playing, setPlaying] = useState(false)
  const rng = useRef(createRng(Date.now()))
  const [question, setQuestion] = useState<Question | null>(null)
  const [scores, setScores] = useState<number[]>([])
  const [points, setPoints] = useState(0)
  const [empty, setEmpty] = useState(false)

  const next = () => {
    const q = practiceQuestion(rng.current, { matches, images, types, competitions, featuredClubs, difficulty, recent, hot })
    setEmpty(q === null)
    setQuestion(q)
  }
  const start = () => {
    setScores([])
    setPoints(0)
    setPlaying(true)
    next()
  }

  if (!playing) {
    return (
      <div className="animate-rise space-y-6">
        <section>
          <h2 className="eyebrow mb-3">{t('Competitions')}</h2>
          <div className="flex flex-wrap gap-2">
            <Toggle label={t('Hot now (last 4 months)')} on={hot} onChange={() => setHot(!hot)} />
            <Toggle label={t('Recent (2025–26)')} on={recent} onChange={() => setRecent(!recent)} />
            <Toggle label={t('Real Madrid & Barcelona')} on={featuredClubs} onChange={() => setFeaturedClubs(!featuredClubs)} />
            {groups.map((g) => (
              <Toggle key={g} label={g} on={competitions.includes(g)} onChange={() => setCompetitions(toggle(competitions, g))} />
            ))}
          </div>
          <p className="mt-2 text-xs text-white/65">{t('None selected = all.')}</p>
        </section>
        <section>
          <h2 className="eyebrow mb-3">{t('Round types')}</h2>
          <div className="flex flex-wrap gap-2">
            {ALL_ROUND_TYPES.map((type) => (
              <Toggle key={type} label={t(ROUND_LABELS[type])} on={types.includes(type)} onChange={() => setTypes(toggle(types, type))} />
            ))}
          </div>
          <p className="mt-2 text-xs text-white/65">{t('None selected = all.')}</p>
        </section>
        <div className="space-y-3">
          <button className={buttonClass} onClick={start}>
            {t('Start practice')}
          </button>
          <button className={ghostClass} onClick={onExit}>
            {t('Back')}
          </button>
        </div>
      </div>
    )
  }

  const round = scores.length + 1
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-white/50">
        <span>{t('Practice · {difficulty} · round {n}', { difficulty: t(DIFFICULTIES.find((d) => d.id === difficulty)!.label), n: round })}</span>
        <button className="underline" onClick={() => setPlaying(false)}>
          {t('Filters')}
        </button>
      </div>
      {/* Bars fill in blocks of five rounds; the pill shows the whole session total. */}
      <ProgressBar total={5} scores={scores.slice(Math.floor(scores.length / 5) * 5)} totalPoints={points} />
      {empty || !question ? (
        <p className="text-white/70">
          {t('No questions match these filters (some round types need more matches or photos than one competition has). Try loosening them.')}
        </p>
      ) : (
        <RoundHost
          key={scores.length}
          question={question}
          onComplete={(r) => {
            setScores((s) => [...s, r.score])
            setPoints((p) => p + roundPoints(r))
            next()
          }}
        />
      )}
    </div>
  )
}
