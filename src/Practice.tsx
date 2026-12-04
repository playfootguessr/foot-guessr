import { t } from './lib/i18n'
import { useMemo, useRef, useState } from 'react'
import { ProgressBar, RoundHost } from './Game'
import { ALL_ROUND_TYPES } from './lib/daily'
import { images, matches } from './lib/data'
import type { Difficulty } from './lib/difficulty'
import { ROUND_LABELS, competitionGroups, practiceQuestion } from './lib/practice'
import { createRng } from './lib/rng'
import { roundPoints } from './lib/timing'
import { buttonClass, ghostClass } from './rounds/shared'
import { DifficultyPicker, Toggle } from './ui'
import type { Question, RoundType } from './types'

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export default function Practice({ onExit, difficulty, onDifficulty }: { onExit: () => void; difficulty: Difficulty; onDifficulty: (d: Difficulty) => void }) {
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
      <div className="fill animate-rise gap-5">
        <DifficultyPicker value={difficulty} onChange={onDifficulty} />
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
        <div className="action-bar flex gap-2">
          <button className={`${buttonClass} !w-auto flex-[2]`} onClick={start}>
            {t('Start practice')}
          </button>
          <button className={`${ghostClass} !w-auto flex-1`} onClick={onExit}>
            {t('Back')}
          </button>
        </div>
      </div>
    )
  }

  const round = scores.length + 1
  return (
    <div className="fill gap-2">
      {/* Bars fill in blocks of five rounds; the pill shows the whole session total. */}
      <ProgressBar
        total={5}
        scores={scores.slice(Math.floor(scores.length / 5) * 5)}
        totalPoints={points}
        label={t('Practice · round {n}', { n: round })}
        action={
          <button className="inline-flex min-h-11 items-center px-2 text-xs font-semibold uppercase tracking-wider underline" onClick={() => setPlaying(false)}>
            {t('Filters')}
          </button>
        }
      />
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
