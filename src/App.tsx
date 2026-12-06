import { type Lang, setLang, t } from './lib/i18n'
import { asset } from './lib/asset'
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { track } from './lib/analytics'
import { lockInFeedback, setFeedbackEnabled } from './lib/feedback'
import Game from './Game'
import Results from './Results'
import { mergeBadges } from './lib/badges'
import { challengeMessage, parseChallenge } from './lib/challenge'
import { dateKey, dayNumber, pickDaily } from './lib/daily'
import { getPlayerImage, images, matches } from './lib/data'
import { type DayResult, type Progress, loadProgress, personalBest, recordDay, recordDrill, streakInfo, resumeResults, saveProgress, streakWithFreeze, withInProgress } from './lib/progress'
import { navAction } from './lib/nav'
import { hashSeed } from './lib/rng'
import type { Question, RoundResult } from './types'

import { roundPoints } from './lib/timing'

// Screens that are not the Daily load on demand, so the home page ships less code (Career carries its whole data set).
const Room = lazy(() => import('./Room'))
const Practice = lazy(() => import('./Practice'))
const Stats = lazy(() => import('./Stats'))
const Learn = lazy(() => import('./Learn'))
const Transfers = lazy(() => import('./Transfers'))
const Season = lazy(() => import('./Season'))
const Career = lazy(() => import('./CareerEntry'))
const DailyDrill = lazy(() => import('./DailyDrill'))
import Home from './Home'
import type { Difficulty } from './lib/difficulty'

type View = 'home' | 'stats' | 'daily' | 'results' | 'practice' | 'transfers' | 'learn' | 'room' | 'season' | 'career' | 'drill'

function loadDaily(key: string): { questions: Question[] } | { error: string } {
  try {
    return { questions: pickDaily(key, { matches, images }) }
  } catch {
    return { error: String(matches.length) }
  }
}

export default function App() {
  const key = dateKey(new Date())
  const dayNo = dayNumber(key)
  const daily = useMemo(() => loadDaily(key), [key])
  // The language and the sound switch are read by every child while it renders, so set them when the
  // saved progress is first loaded (and again when the player changes them), not on every render.
  const [progress, setProgress] = useState<Progress>(() => {
    const saved = loadProgress()
    setLang(saved.lang ?? (navigator.language?.startsWith('ar') ? 'ar' : 'en'))
    setFeedbackEnabled(saved.feedback === true)
    return saved
  })
  const [view, setView] = useState<View>('home')
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  // Every screen starts at the top, and the phone's Back button returns Home instead of leaving the site.
  // Each non-Home screen is ONE history entry (see lib/nav.ts), so Home is always a single step back.
  const go = useCallback((to: View) => {
    const action = navAction(history.state?.view, to)
    if (action === 'push') history.pushState({ view: to }, '')
    else if (action === 'replace') history.replaceState({ view: to }, '')
    else if (action === 'back') history.back()
    setView(to)
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view])
  useEffect(() => {
    const back = (e: PopStateEvent) => setView((e.state?.view as View | undefined) ?? 'home')
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  const banner = useMemo(
    () => ['Lionel Messi', 'Neymar', 'Kylian Mbappé'].map(getPlayerImage).filter((p) => p !== undefined),
    [],
  )

  // Arabic for visitors whose browser is in Arabic, until they choose otherwise.
  const lang: Lang = progress.lang ?? (navigator.language?.startsWith('ar') ? 'ar' : 'en')
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])
  const switchLang = () => {
    const next: Progress = { ...progress, lang: lang === 'ar' ? 'en' : 'ar' }
    setLang(next.lang!)
    saveProgress(next)
    setProgress(next)
  }

  const feedbackOn = progress.feedback === true
  const toggleFeedback = () => {
    const next: Progress = { ...progress, feedback: !feedbackOn }
    saveProgress(next)
    setProgress(next)
    setFeedbackEnabled(!feedbackOn)
    if (!feedbackOn) lockInFeedback(1000) // a short sample so the player hears what they switched on
  }

  const today = progress.days[key]
  const streak = streakWithFreeze(progress.days, key)
  const [newBadges, setNewBadges] = useState<string[]>([])
  const [challenge] = useState(() => parseChallenge(window.location.hash))
  // While the player reads the home page, fetch the flags the Career creation screen will show.
  useEffect(() => {
    const id = window.setTimeout(() => void import('./CareerEntry').then((m) => m.preloadFlags()), 800)
    return () => window.clearTimeout(id)
  }, [])
  const [careerHash] = useState(() => (window.location.hash.startsWith('#career=') ? window.location.hash : null))
  useEffect(() => {
    if (careerHash) go('career')
  }, [careerHash, go])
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
  const resumed = 'questions' in daily ? resumeResults(progress, key, daily.questions.length) : []
  const markLearned = (id: string) => {
    const next = { ...progress, learned: [...new Set([...learned, id])] }
    saveProgress(next)
    setProgress(next)
  }
  const learnImage = useMemo(() => images.find((i) => i.subject === 'trophy') ?? images.find((i) => i.subject === 'stadium'), [])

  const saveRound = (results: RoundResult[]) => {
    const next = withInProgress(progress, key, results)
    saveProgress(next)
    setProgress(next)
  }
  const finish = (results: RoundResult[]) => {
    if (!('questions' in daily)) return
    // A day that is already saved is never overwritten (stale tab, replay): just show the saved result.
    if (progress.days[key]) return go('results')
    const rounds = results.map((r, i) => ({
      type: daily.questions[i].type,
      matchId: daily.questions[i].matchId,
      score: r.score,
      bonus: r.bonus ?? 0,
    }))
    const result: DayResult = { total: rounds.reduce((s, r) => s + roundPoints(r), 0), squares: '', rounds }
    const recorded = recordDay(progress, key, result)
    const merged = mergeBadges(progress.badges, recorded.days)
    const next = { ...recorded, badges: merged.all }
    setNewBadges(merged.fresh)
    saveProgress(next)
    setProgress(next)
    go('results')
    track('daily-finished')
    // Anonymous retention signal: this browser had already played on an earlier day.
    if (Object.keys(progress.days).some((d) => d !== key)) track('returning-finished')
  }

  const inGame = view !== 'home'
  const newPlayer = Object.keys(progress.days).length === 0 && learned.length === 0

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-2 pt-3 md:max-w-3xl md:px-8 lg:max-w-6xl lg:pt-8">
      <header className={`flex items-center justify-between ${inGame ? 'mb-1' : 'mb-3 lg:mb-8'}`}>
        <button onClick={() => go('home')} className="flex min-h-11 items-center gap-2 text-start" aria-label={t('Football Guessr home')}>
          <span className="card flex h-9 w-9 items-center justify-center rounded-full text-lg">⚽</span>
          <span dir="ltr" className="display whitespace-nowrap text-xl" style={{ textTransform: 'uppercase' }}>
            Football <span className="text-grass-bright">Guessr</span>
          </span>
        </button>
        <span className="flex items-center gap-2">
          {view === 'home' && (
            <button
              onClick={toggleFeedback}
              aria-pressed={feedbackOn}
              aria-label={t('Sound and vibration')}
              title={t('Sound and vibration')}
              className={`card min-h-11 min-w-11 px-3 py-1.5 text-lg active:scale-95 ${feedbackOn ? 'border-grass/70 bg-grass/25' : 'opacity-80'}`}
            >
              <span aria-hidden="true">{feedbackOn ? '🔊' : '🔇'}</span>
            </button>
          )}
          {view === 'home' && (
            <button
              onClick={switchLang}
              lang={lang === 'ar' ? 'en' : 'ar'}
              className="card min-h-11 px-3 py-1.5 text-sm font-semibold text-white/80 active:scale-95"
            >
              {lang === 'ar' ? 'English' : 'العربية'}
            </button>
          )}
        </span>
      </header>

      {view === 'home' && (
        <Home
          daily={daily}
          dayNo={dayNo}
          today={today}
          streak={streak}
          resumed={resumed.length}
          challengeNote={challengeNote}
          dailyImg={dailyImg}
          practiceImg={practiceImg}
          learnImage={learnImage}
          banner={banner}
          learnedCount={learned.length}
          newPlayer={newPlayer}
          career={progress.career}
          careerStats={progress.careerStats}
          drill={progress.drills?.[key]}
          go={go}
        />
      )}

      {view !== 'home' && (
        <div className="fill mx-auto w-full md:max-w-2xl lg:max-w-3xl">
          <Suspense fallback={<p className="py-10 text-center text-white/65">{t('Loading…')}</p>}>
          {view === 'daily' && 'questions' in daily && (
            <Game
              questions={daily.questions}
              initial={resumed.map((r) => ({ score: r.score, bonus: r.bonus, answer: null }))}
              onProgress={saveRound}
              onFinish={finish}
            />
          )}

          {view === 'results' && challengeNote && <div className="mb-4">{challengeNote}</div>}

          {view === 'results' && today && (
            <Results dayNo={dayNo} result={today} streak={streak} previousBest={personalBest(progress.days, key)} newBadges={newBadges} onHome={() => go('home')} onPractice={() => go('practice')} onStats={() => go('stats')} />
          )}

          {view === 'stats' && <Stats days={progress.days} today={key} badges={progress.badges ?? []} onExit={() => go('home')} />}

          {view === 'room' && <Room onExit={() => go('home')} />}

          {view === 'practice' && <Practice onExit={() => go('home')} difficulty={difficulty} onDifficulty={setDifficulty} />}

          {view === 'learn' && <Learn learned={learned} onLearned={markLearned} onExit={() => go('home')} />}

          {view === 'season' && (
            <Season
              best={progress.season?.best}
              onExit={() => go('career')}
              onFinished={(id) => {
                const order = ['youth', 'squad', 'rising', 'rep', 'fans', 'form', 'legend']
                const prev = progress.season
                const best = prev?.best && order.indexOf(prev.best) > order.indexOf(id) ? prev.best : id
                const next = { ...progress, season: { plays: (prev?.plays ?? 0) + 1, best } }
                saveProgress(next)
                setProgress(next)
              }}
            />
          )}
          {view === 'career' && (
            <Career
              stats={progress.careerStats}
              saved={progress.career}
              today={key}
              hash={careerHash}
              onSeason={() => go('season')}
              onExit={() => go('home')}
              onSave={(c) => {
                const next = { ...progress, career: c ?? undefined }
                saveProgress(next)
                setProgress(next)
              }}
              onFinished={(_c, stat) => {
                const next = { ...progress, career: undefined, careerStats: stat }
                saveProgress(next)
                setProgress(next)
              }}
            />
          )}
          {view === 'drill' && (
            <DailyDrill
              today={key}
              dayNo={dayNo}
              played={progress.drills?.[key]}
              streak={streakInfo(progress.drills ?? {}, key).current}
              onExit={() => go('home')}
              onDone={(r) => {
                const next = recordDrill(progress, key, { drill: r.drill, made: r.made, of: r.of, score: r.score })
                saveProgress(next)
                setProgress(next)
              }}
            />
          )}
          {view === 'transfers' && <Transfers onExit={() => go('home')} difficulty={difficulty} onDifficulty={setDifficulty} />}
          </Suspense>
        </div>
      )}

      {view === 'home' && (
        <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-4 pt-2 text-center text-xs text-white/70">
          <button className="inline-flex min-h-11 items-center px-3 underline lg:hidden" onClick={() => go('room')}>
            {t('Play with friends')}
          </button>
          {Object.keys(progress.days).length > 0 && (
            <button className="inline-flex min-h-11 items-center px-3 underline" onClick={() => go('stats')}>
              {t('My stats')}
            </button>
          )}
          <a className="inline-flex min-h-11 items-center px-3 underline" href={asset('/privacy.html')}>
            {t('Privacy and photo credits')}
          </a>
        </footer>
      )}
    </main>
  )
}
