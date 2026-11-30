import { asset } from './lib/asset'
import { useEffect, useMemo, useState } from 'react'
import { track } from './lib/analytics'
import Game from './Game'
import Room from './Room'
import Practice from './Practice'
import Results from './Results'
import { challengeMessage, parseChallenge } from './lib/challenge'
import { dateKey, dayNumber, pickDaily } from './lib/daily'
import { getPlayerImage, images, matches } from './lib/data'
import { type DayResult, type Progress, loadProgress, saveProgress, streakInfo } from './lib/progress'
import { hashSeed } from './lib/rng'
import type { MatchImage, Question, RoundResult } from './types'

import Learn from './Learn'
import { lessons } from './lib/learn'
import { MAX_ROUND_POINTS, roundPoints } from './lib/timing'
import Transfers from './Transfers'
import { DIFFICULTIES, type Difficulty } from './lib/difficulty'

type View = 'home' | 'daily' | 'results' | 'practice' | 'transfers' | 'learn' | 'room'

function loadDaily(key: string): { questions: Question[] } | { error: string } {
  try {
    return { questions: pickDaily(key, { matches, images }) }
  } catch {
    return { error: `Not enough content to build today's game (${matches.length} matches loaded).` }
  }
}

/** Big photo card, like the mode cards on the home screen. */
function ModeCard({
  title,
  subtitle,
  image,
  delay,
  onClick,
  badge,
  collage,
}: {
  title: string
  subtitle: string
  image?: MatchImage
  delay: number
  onClick: () => void
  badge?: string
  /** Several portraits side by side instead of one photo. */
  collage?: { file: string; author: string; license: string }[]
}) {
  return (
    <button
      onClick={onClick}
      style={{ animationDelay: `${delay}ms` }}
      className="group relative block h-44 w-full animate-rise lg:h-60 overflow-hidden rounded-3xl border border-white/10 text-left shadow-xl shadow-black/40 transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98]"
    >
      {!image && !collage && <div className="absolute inset-0 bg-gradient-to-br from-coral/60 via-[#1b2250] to-[#060b1e]" />}
      {collage && (
        <div className="absolute inset-0 flex">
          {collage.map((c) => (
            <img key={c.file} src={asset(c.file)} alt="" className="h-full min-w-0 flex-1 object-cover object-top transition-transform duration-500 group-hover:scale-105" />
          ))}
        </div>
      )}
      {image && (
        <img
          src={asset(image.file)}
          alt=""
          className="absolute inset-0 h-full w-full animate-kenburns object-cover transition-transform duration-500 group-hover:scale-110"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
      {badge && (
        <span className="absolute right-3 top-3 rounded-full bg-coral px-3 py-1 text-xs font-bold shadow-lg">{badge}</span>
      )}
      <div className="absolute inset-x-0 bottom-0 p-4">
        <p className="text-3xl font-bold leading-tight">{title}</p>
        <p className="text-sm text-white/80">{subtitle}</p>
      </div>
      {collage && (
        <span className="absolute bottom-1 right-3 max-w-[60%] truncate text-[9px] text-white/40">
          Photos: {[...new Set(collage.map((c) => c.author))].join(', ')} · CC BY-SA
        </span>
      )}
      {image && (
        <span className="absolute bottom-1 right-3 max-w-[60%] truncate text-[9px] text-white/40">
          Photo: {image.author} · {image.license}
        </span>
      )}
    </button>
  )
}

export default function App() {
  const key = dateKey(new Date())
  const dayNo = dayNumber(key)
  const daily = useMemo(() => loadDaily(key), [key])
  const [progress, setProgress] = useState<Progress>(loadProgress)
  const [view, setView] = useState<View>('home')
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  const banner = useMemo(
    () => ['Lionel Messi', 'Neymar', 'Kylian Mbappé'].map(getPlayerImage).filter((p) => p !== undefined),
    [],
  )

  const today = progress.days[key]
  const streak = streakInfo(progress.days, key)
  const [challenge] = useState(() => parseChallenge(window.location.hash))
  useEffect(() => {
    if (challenge) track('challenge-opened')
  }, [challenge])
  const challengeNote = challenge && (
    <p role="status" className="card animate-pop border-gold/40 p-3 text-sm font-semibold text-gold">
      ⚔️ {challengeMessage(challenge, dayNo, today?.total ?? null)}
    </p>
  )

  const [dailyImg, practiceImg] = useMemo(() => {
    const action = images.filter((i) => i.subject === 'action')
    if (action.length === 0) return [undefined, undefined]
    const h = hashSeed(key)
    return [action[h % action.length], action[(h + 5) % action.length]]
  }, [key])

  const learned = progress.learned ?? []
  const markLearned = (id: string) => {
    const next = { ...progress, learned: [...new Set([...learned, id])] }
    saveProgress(next)
    setProgress(next)
  }
  const learnImage = useMemo(() => images.find((i) => i.subject === 'trophy') ?? images.find((i) => i.subject === 'stadium'), [])

  const finish = (results: RoundResult[]) => {
    if (!('questions' in daily)) return
    const rounds = results.map((r, i) => ({
      type: daily.questions[i].type,
      matchId: daily.questions[i].matchId,
      score: r.score,
      bonus: r.bonus ?? 0,
    }))
    const result: DayResult = { total: rounds.reduce((s, r) => s + roundPoints(r), 0), squares: '', rounds }
    const next = { ...progress, days: { ...progress.days, [key]: result } }
    saveProgress(next)
    setProgress(next)
    setView('results')
    track('daily-finished')
  }

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-10 pt-5 md:max-w-3xl md:px-8 lg:max-w-6xl lg:pt-8">
      <header className="mb-6 flex items-center justify-between lg:mb-10">
        <button
          onClick={() => setView('home')}
          className="flex items-center gap-3 text-left"
          aria-label="Football Guessr home"
        >
          <span className="card flex h-11 w-11 items-center justify-center rounded-full text-xl">⚽</span>
          <span className="text-xl font-extrabold tracking-tight">
            Football <span className="text-coral">Guessr</span>
          </span>
        </button>
        <span className="card px-3 py-1.5 text-sm font-semibold text-white/80">#{dayNo}</span>
      </header>

      {view === 'home' && (
        <div className="grid gap-3 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
          <div className="space-y-3 lg:sticky lg:top-8 lg:space-y-5">
          <div className="animate-rise pb-1">
            <p className="text-2xl font-bold leading-snug lg:text-5xl lg:leading-tight">
              Name the match.
              <br />
              <span className="text-white/60">Nail the moment.</span>
            </p>
            {streak.current > 0 && (
              <p className="mt-3 inline-block animate-pop rounded-full bg-gold/15 px-3 py-1 text-sm font-semibold text-gold">
                🔥 {streak.current}-day streak · best {streak.best}
              </p>
            )}
          </div>
          {challengeNote}
          <button
            onClick={() => setView('room')}
            className="flex w-full animate-rise items-center gap-3 rounded-3xl bg-coral px-4 py-3 text-left shadow-lg shadow-coral/30 transition active:scale-[0.98]"
          >
            <span className="text-3xl" aria-hidden="true">
              👥
            </span>
            <span>
              <span className="block text-lg font-bold leading-tight">Play with friends</span>
              <span className="block text-sm text-white/85">Create a room or join with a code</span>
            </span>
          </button>
          <div className="animate-rise" style={{ animationDelay: '40ms' }}>
            <div role="radiogroup" aria-label="Difficulty" className="card flex gap-1 p-1">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  role="radio"
                  aria-checked={difficulty === d.id}
                  onClick={() => setDifficulty(d.id)}
                  className={`flex-1 rounded-full px-3 py-2 text-sm font-bold transition active:scale-95 ${
                    difficulty === d.id ? 'bg-coral text-white shadow-lg shadow-coral/30' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 px-2 text-xs text-white/50">
              {DIFFICULTIES.find((d) => d.id === difficulty)!.blurb} Applies to Practice and Transfers. Daily is the same for everyone.
            </p>
          </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:gap-5">
          {'error' in daily ? (
            <p className="text-white/60">{daily.error}</p>
          ) : today ? (
            <ModeCard
              title="Daily"
              subtitle={`Done · ${today.total.toLocaleString('en-US')} / ${(today.rounds.length * MAX_ROUND_POINTS).toLocaleString('en-US')}. Tap to see your result`}
              image={dailyImg}
              delay={80}
              badge="✓ Played"
              onClick={() => setView('results')}
            />
          ) : (
            <ModeCard
              title="Daily"
              subtitle="Play today's 5-round challenge"
              image={dailyImg}
              delay={80}
              badge="NEW"
              onClick={() => setView('daily')}
            />
          )}
          <ModeCard
            title="Practice"
            subtitle="Endless rounds, your filters"
            image={practiceImg}
            delay={180}
            onClick={() => setView('practice')}
          />
          <ModeCard
            title="Transfers"
            subtitle="Fees, clubs and big-money moves"
            collage={banner}
            delay={280}
            badge="NEW"
            onClick={() => setView('transfers')}
          />
          <ModeCard
            title="Learn"
            subtitle={`New to football? ${learned.length} of ${lessons.length} lessons done`}
            image={learnImage}
            delay={380}
            badge={learned.length === 0 ? 'START HERE' : undefined}
            onClick={() => setView('learn')}
          />
          </div>
        </div>
      )}

      {view !== 'home' && (
        <div className="mx-auto md:max-w-2xl lg:max-w-3xl">
          {view === 'daily' && 'questions' in daily && <Game questions={daily.questions} onFinish={finish} />}

          {view === 'results' && challengeNote && <div className="mb-4">{challengeNote}</div>}

          {view === 'results' && today && (
            <Results dayNo={dayNo} result={today} streak={streak} onHome={() => setView('home')} onPractice={() => setView('practice')} />
          )}

          {view === 'room' && <Room onExit={() => setView('home')} />}

          {view === 'practice' && <Practice onExit={() => setView('home')} difficulty={difficulty} />}

          {view === 'learn' && <Learn learned={learned} onLearned={markLearned} onExit={() => setView('home')} />}

          {view === 'transfers' && <Transfers onExit={() => setView('home')} difficulty={difficulty} />}
        </div>
      )}

      {view === 'home' && (
        <footer className="mt-10 text-center text-xs text-white/40">
          <a className="underline" href={asset('/privacy.html')}>
            Privacy and photo credits
          </a>
        </footer>
      )}
    </main>
  )
}
