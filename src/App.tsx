import { type Lang, setLang, t } from './lib/i18n'
import { asset } from './lib/asset'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { track } from './lib/analytics'
import { lockInFeedback, setFeedbackEnabled } from './lib/feedback'
import Game from './Game'
import Room from './Room'
import Practice from './Practice'
import Results from './Results'
import { challengeMessage, parseChallenge } from './lib/challenge'
import { dateKey, dayNumber, pickDaily } from './lib/daily'
import { getPlayerImage, images, matches } from './lib/data'
import { type DayResult, type Progress, loadProgress, personalBest, saveProgress, streakInfo } from './lib/progress'
import { hashSeed } from './lib/rng'
import type { MatchImage, Question, RoundResult } from './types'

import Learn from './Learn'
import { lessons } from './lib/learn'
import { MAX_ROUND_POINTS, roundPoints } from './lib/timing'
import Transfers from './Transfers'
import Career, { preloadFlags } from './Career'
import Season from './Season'
import { parseCareerLink } from './lib/career'
import { Facts, NextDaily, RotatingLine } from './HomeLive'
import { DIFFICULTIES, type Difficulty } from './lib/difficulty'

// The live 3D cover loads only on desktop with a pointer and WebGL; phones keep the still poster.
const Scene3D = lazy(() => import('./season3d/Scene3D'))
function LiveCover() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const ok = matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches && !!document.createElement('canvas').getContext('webgl')
    if (!ok) return
    const id = window.setTimeout(() => setOn(true), 1200)
    return () => window.clearTimeout(id)
  }, [])
  if (!on) return null
  return (
    <div className="absolute inset-0 animate-fade-in" aria-hidden="true">
      <Suspense fallback={null}>
        <Scene3D id="final" />
      </Suspense>
    </div>
  )
}

type View = 'home' | 'daily' | 'results' | 'practice' | 'transfers' | 'learn' | 'room' | 'season' | 'career'

function loadDaily(key: string): { questions: Question[] } | { error: string } {
  try {
    return { questions: pickDaily(key, { matches, images }) }
  } catch {
    return { error: String(matches.length) }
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
  cover,
  featured,
}: {
  title: string
  subtitle: string
  image?: MatchImage
  delay: number
  onClick: () => void
  badge?: string
  /** Several portraits side by side instead of one photo. */
  collage?: { file: string; author: string; license: string }[]
  /** A picture drawn in code (no photo credit), with the live 3D scene on top where the device allows it. */
  cover?: string
  /** Stands out from the other cards: taller, gold glow, spans both columns. */
  featured?: boolean
}) {
  return (
    <button
      onClick={onClick}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return
        const r = e.currentTarget.getBoundingClientRect()
        const x = (e.clientX - r.left) / r.width - 0.5
        const y = (e.clientY - r.top) / r.height - 0.5
        e.currentTarget.style.transform = `perspective(700px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.transform = ''
      }}
      style={{ animationDelay: `${delay}ms` }}
      className={`group relative block w-full animate-rise overflow-hidden rounded-3xl text-start ${featured ? 'season-card h-56 md:col-span-2 lg:h-80' : 'h-44 border border-white/10 lg:h-60'}  shadow-xl shadow-black/40 transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98]`}
    >
      {cover && (
        <>
          <img src={asset(cover)} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <LiveCover />
        </>
      )}
      {!image && !collage && !cover && <div className="absolute inset-0 bg-gradient-to-br from-coral/60 via-[#1b2250] to-[#060b1e]" />}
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
        <span className={`absolute end-3 top-3 rounded-full px-3 py-1 text-xs font-bold shadow-lg ${featured ? 'season-badge bg-amber-400 text-[#1b1400]' : 'bg-coral'}`}>{badge}</span>
      )}
      <div className="absolute inset-x-0 bottom-0 p-4">
        <p className={`font-bold leading-tight ${featured ? 'text-4xl lg:text-5xl' : 'text-3xl'}`}>{title}</p>
        <p className="text-sm text-white/80">{subtitle}</p>
      </div>
      {collage && (
        <span className="absolute bottom-1 end-3 max-w-[60%] truncate text-[11px] text-white/75">
          {t('Photos: {authors}', { authors: [...new Set(collage.map((c) => c.author))].join(', ') })} · CC BY-SA
        </span>
      )}
      {image && (
        <span className="absolute bottom-1 end-3 max-w-[60%] truncate text-[11px] text-white/75">
          {t('Photo: {author}', { author: image.author })} · {image.license}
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
  // Every screen starts at the top, and the phone's Back button returns to the previous screen instead of leaving the site.
  useEffect(() => {
    window.scrollTo(0, 0)
    if (view === 'home') {
      if (history.state?.view) history.back()
    } else if (history.state?.view !== view) {
      history.pushState({ view }, '')
    }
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
  setLang(lang)
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])
  const switchLang = () => {
    const next: Progress = { ...progress, lang: lang === 'ar' ? 'en' : 'ar' }
    saveProgress(next)
    setProgress(next)
  }

  const feedbackOn = progress.feedback === true
  setFeedbackEnabled(feedbackOn)
  const toggleFeedback = () => {
    const next: Progress = { ...progress, feedback: !feedbackOn }
    saveProgress(next)
    setProgress(next)
    setFeedbackEnabled(!feedbackOn)
    if (!feedbackOn) lockInFeedback(1000) // a short sample so the player hears what they switched on
  }

  const today = progress.days[key]
  const streak = streakInfo(progress.days, key)
  const [challenge] = useState(() => parseChallenge(window.location.hash))
  // While the player reads the home page, fetch the flags the Career creation screen will show.
  useEffect(() => {
    const id = window.setTimeout(preloadFlags, 800)
    return () => window.clearTimeout(id)
  }, [])
  const [careerLink] = useState(() => parseCareerLink(window.location.hash))
  useEffect(() => {
    if (careerLink) setView('career')
  }, [careerLink])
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
    // Anonymous retention signal: this browser had already played on an earlier day.
    if (Object.keys(progress.days).some((d) => d !== key)) track('returning-finished')
  }

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-10 pt-5 md:max-w-3xl md:px-8 lg:max-w-6xl lg:pt-8">
      <header className="mb-6 flex items-center justify-between lg:mb-10">
        <button
          onClick={() => setView('home')}
          className="flex items-center gap-3 text-start"
          aria-label={t('Football Guessr home')}
        >
          <span className="card flex h-11 w-11 items-center justify-center rounded-full text-xl">⚽</span>
          <span dir="ltr" className="text-xl font-extrabold tracking-tight">
            Football <span className="text-coral">Guessr</span>
          </span>
        </button>
        <span className="flex items-center gap-2">
          {view === 'home' && (
            <button
              onClick={toggleFeedback}
              aria-pressed={feedbackOn}
              aria-label={t('Sound and vibration')}
              title={t('Sound and vibration')}
              className={`card min-h-11 min-w-11 px-3 py-1.5 text-lg active:scale-95 ${feedbackOn ? 'border-coral/70 bg-coral/25' : 'opacity-80'}`}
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
          <span dir="ltr" className="card px-3 py-1.5 text-sm font-semibold text-white/80">#{dayNo}</span>
        </span>
      </header>

      {view === 'home' && (
        <div className="grid gap-3 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
          <div className="space-y-3 lg:sticky lg:top-8 lg:space-y-5">
          <div className="animate-rise pb-1">
            <p className="text-2xl font-bold leading-snug lg:text-5xl lg:leading-tight">
              {t('Name the match.')}
              <br />
              <span className="shimmer-text">{t('Nail the moment.')}</span>
            </p>
            <RotatingLine />
            <NextDaily played={!!today} />
            <Facts
              items={[
                { n: matches.length, label: 'iconic matches' },
                { n: lessons.length, label: 'lessons for beginners' },
                { n: 5500, label: 'points in a daily' },
              ]}
            />
            {streak.current > 0 && (
              <p className="mt-3 inline-block animate-pop rounded-full bg-gold/15 px-3 py-1 text-sm font-semibold text-gold">
                {t('🔥 {current}-day streak · best {best}', streak)}
              </p>
            )}
          </div>
          {challengeNote}
          <button
            onClick={() => setView('room')}
            className="flex w-full animate-rise items-center gap-3 rounded-3xl bg-coral px-4 py-3 text-start shadow-lg shadow-coral/30 transition active:scale-[0.98]"
          >
            <span className="text-3xl" aria-hidden="true">
              👥
            </span>
            <span>
              <span className="block text-lg font-bold leading-tight">{t('Play with friends')}</span>
              <span className="block text-sm text-white/85">{t('Create a room or join with a code')}</span>
            </span>
          </button>
          <div className="animate-rise" style={{ animationDelay: '40ms' }}>
            <div role="radiogroup" aria-label={t('Difficulty')} className="card flex gap-1 p-1">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  role="radio"
                  aria-checked={difficulty === d.id}
                  onClick={() => setDifficulty(d.id)}
                  className={`min-h-11 flex-1 rounded-full px-3 py-2 text-sm font-bold transition active:scale-95 ${
                    difficulty === d.id ? 'bg-coral text-white shadow-lg shadow-coral/30' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {t(d.label)}
                </button>
              ))}
            </div>
            <p className="mt-1.5 px-2 text-xs text-white/50">
              {t(DIFFICULTIES.find((d) => d.id === difficulty)!.blurb)} {t('Applies to Practice and Transfers. Daily is the same for everyone.')}
            </p>
          </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:gap-5">
          <ModeCard
            title={t('Career')}
            cover="/images/season-cover.png"
            featured
            subtitle={
              progress.career
                ? t('Continue: age {age}', { age: progress.career.age })
                : progress.careerStats?.best
                  ? t('Best career: {n} points', { n: progress.careerStats.best.toLocaleString('en-US') })
                  : t('A fictional football career, from age 16 to retirement.')
            }
            delay={0}
            badge={t('NEW')}
            onClick={() => setView('career')}
          />
          {'error' in daily ? (
            <p className="text-white/60">{t("Not enough content to build today's game ({count} matches loaded).", { count: daily.error })}</p>
          ) : today ? (
            <ModeCard
              title={t('Daily')}
              subtitle={t('Done · {total} / {max}. Tap to see your result', { total: today.total.toLocaleString('en-US'), max: (today.rounds.length * MAX_ROUND_POINTS).toLocaleString('en-US') })}
              image={dailyImg}
              delay={80}
              badge={t('✓ Played')}
              onClick={() => setView('results')}
            />
          ) : (
            <ModeCard
              title={t('Daily')}
              subtitle={t("Play today's 5-round challenge")}
              image={dailyImg}
              delay={80}
              badge={t('NEW')}
              onClick={() => setView('daily')}
            />
          )}
          <ModeCard
            title={t('Practice')}
            subtitle={t('Endless rounds, your filters')}
            image={practiceImg}
            delay={180}
            onClick={() => setView('practice')}
          />
          <ModeCard
            title={t('Transfers')}
            subtitle={t('Fees, clubs and big-money moves')}
            collage={banner}
            delay={280}
            badge={t('NEW')}
            onClick={() => setView('transfers')}
          />
          <ModeCard
            title={t('Learn')}
            subtitle={t('New to football? {done} of {all} lessons done', { done: learned.length, all: lessons.length })}
            image={learnImage}
            delay={380}
            badge={learned.length === 0 ? t('START HERE') : undefined}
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
            <Results dayNo={dayNo} result={today} streak={streak} previousBest={personalBest(progress.days, key)} onHome={() => setView('home')} onPractice={() => setView('practice')} />
          )}

          {view === 'room' && <Room onExit={() => setView('home')} />}

          {view === 'practice' && <Practice onExit={() => setView('home')} difficulty={difficulty} />}

          {view === 'learn' && <Learn learned={learned} onLearned={markLearned} onExit={() => setView('home')} />}

          {view === 'season' && (
            <Season
              best={progress.season?.best}
              onExit={() => setView('career')}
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
              link={careerLink}
              onSeason={() => setView('season')}
              onExit={() => setView('home')}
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
          {view === 'transfers' && <Transfers onExit={() => setView('home')} difficulty={difficulty} />}
        </div>
      )}

      {view === 'home' && (
        <footer className="mt-10 text-center text-xs text-white/65">
          <a className="inline-flex min-h-11 items-center px-4 underline" href={asset('/privacy.html')}>
            {t('Privacy and photo credits')}
          </a>
        </footer>
      )}
    </main>
  )
}
