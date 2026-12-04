import { type Lang, setLang, t } from './lib/i18n'
import { asset } from './lib/asset'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { track } from './lib/analytics'
import { lockInFeedback, setFeedbackEnabled } from './lib/feedback'
import Game from './Game'
import Room from './Room'
import Practice from './Practice'
import Results from './Results'
import { challengeMessage, parseChallenge } from './lib/challenge'
import { dateKey, dayNumber, pickDaily } from './lib/daily'
import { getPlayerImage, images, matches } from './lib/data'
import { type DayResult, type Progress, loadProgress, personalBest, recordDay, resumeResults, saveProgress, streakInfo, withInProgress } from './lib/progress'
import { navAction } from './lib/nav'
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
import type { Difficulty } from './lib/difficulty'

type View = 'home' | 'daily' | 'results' | 'practice' | 'transfers' | 'learn' | 'room' | 'season' | 'career'

function loadDaily(key: string): { questions: Question[] } | { error: string } {
  try {
    return { questions: pickDaily(key, { matches, images }) }
  } catch {
    return { error: String(matches.length) }
  }
}

/** Photo card on the home screen: a big one for Daily, small tiles for the other modes. */
function ModeCard({
  title,
  subtitle,
  image,
  delay,
  onClick,
  badge,
  collage,
  cover,
  hero,
  cta,
}: {
  title: string
  subtitle: string
  image?: MatchImage
  delay: number
  onClick: () => void
  badge?: string
  /** Several portraits side by side instead of one photo. */
  collage?: { file: string; author: string; license: string }[]
  /** A picture drawn in code (no photo credit). */
  cover?: string
  /** The dominant card: Daily. */
  hero?: boolean
  /** Call to action shown on the hero card. */
  cta?: string
}) {
  const credit = image
    ? `${t('Photo: {author}', { author: image.author })} · ${image.license}`
    : collage
      ? `${t('Photos: {authors}', { authors: [...new Set(collage.map((c) => c.author))].join(', ') })} · CC BY-SA`
      : ''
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
      className={`group relative block w-full animate-rise overflow-hidden rounded-3xl text-start shadow-xl shadow-black/40 transition-transform duration-200 hover:-translate-y-1 active:scale-[0.98] ${
        hero ? 'season-card h-40 md:col-span-2 lg:h-64' : 'h-[7.25rem] border border-white/10 lg:h-40'
      }`}
    >
      {cover && <img src={asset(cover)} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      {!image && !collage && !cover && <div className="absolute inset-0 bg-gradient-to-br from-coral/60 via-[#1b2250] to-[#060b1e]" />}
      {collage && (
        <div className="absolute inset-0 flex">
          {collage.map((c) => (
            <img key={c.file} src={asset(c.file)} alt="" className="h-full min-w-0 flex-1 object-cover object-top transition-transform duration-500 group-hover:scale-105" />
          ))}
        </div>
      )}
      {image && (
        <img src={asset(image.file)} alt="" className="absolute inset-0 h-full w-full animate-kenburns object-cover transition-transform duration-500 group-hover:scale-110" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
      {badge && (
        <span className={`absolute end-2 top-2 rounded-full px-2.5 py-0.5 text-xs font-bold shadow-lg ${hero ? 'bg-amber-400 text-[#1b1400]' : 'bg-coral'}`}>{badge}</span>
      )}
      <div className={`absolute inset-x-0 bottom-0 p-3 ${cta ? 'pe-28' : ''}`}>
        <p className={`font-bold leading-tight ${hero ? 'text-3xl lg:text-5xl' : 'text-xl'}`}>{title}</p>
        <p className={`text-white/85 ${hero ? 'line-clamp-2 text-sm' : 'line-clamp-2 text-xs leading-snug'}`}>{subtitle}</p>
      </div>
      {cta && (
        <span className="absolute bottom-3 end-3 rounded-full bg-coral px-4 py-2 text-sm font-bold shadow-lg" aria-hidden="true">
          {cta}
        </span>
      )}
      {credit && (
        <span className="absolute start-2 top-2 rounded-full bg-black/60 px-1.5 py-0.5 text-xs text-white/85" title={credit} aria-label={credit}>
          📷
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
    if (careerLink) go('career')
  }, [careerLink, go])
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
    const next = recordDay(progress, key, result)
    saveProgress(next)
    setProgress(next)
    go('results')
    track('daily-finished')
    // Anonymous retention signal: this browser had already played on an earlier day.
    if (Object.keys(progress.days).some((d) => d !== key)) track('returning-finished')
  }

  const inGame = view !== 'home'
  const dailyTotal = 'questions' in daily ? daily.questions.length : 5
  const newPlayer = Object.keys(progress.days).length === 0 && learned.length === 0

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-2 pt-3 md:max-w-3xl md:px-8 lg:max-w-6xl lg:pt-8">
      <header className={`flex items-center justify-between ${inGame ? 'mb-1' : 'mb-3 lg:mb-8'}`}>
        <button onClick={() => go('home')} className="flex min-h-11 items-center gap-2 text-start" aria-label={t('Football Guessr home')}>
          <span className="card flex h-9 w-9 items-center justify-center rounded-full text-lg">⚽</span>
          <span dir="ltr" className="text-lg font-extrabold tracking-tight">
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
        </span>
      </header>

      {view === 'home' && (
        <div className="flex flex-1 flex-col gap-2 lg:grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
          <div className="space-y-2 lg:sticky lg:top-8 lg:space-y-5">
            <div className="animate-rise">
              <p className="text-lg font-bold leading-snug lg:text-5xl lg:leading-tight">
                {t('Name the match.')} <br className="hidden lg:block" />
                <span className="shimmer-text">{t('Nail the moment.')}</span>
              </p>
              <div className="hidden lg:block">
                <RotatingLine />
                <NextDaily played={!!today} />
                <Facts
                  items={[
                    { n: matches.length, label: 'iconic matches' },
                    { n: lessons.length, label: 'lessons for beginners' },
                    { n: 5500, label: 'points in a daily' },
                  ]}
                />
              </div>
              {streak.current > 0 && (
                <p className="mt-2 inline-block animate-pop rounded-full bg-gold/15 px-3 py-0.5 text-sm font-semibold text-gold">
                  {t('🔥 {current}-day streak · best {best}', streak)}
                </p>
              )}
            </div>
            {challengeNote}
            <button
              onClick={() => go('room')}
              className="hidden min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-white/80 underline lg:flex"
            >
              <span aria-hidden="true">👥</span> {t('Play with friends')}
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-2 lg:gap-5">
            {'error' in daily ? (
              <p className="text-white/60">{t("Not enough content to build today's game ({count} matches loaded).", { count: daily.error })}</p>
            ) : today ? (
              <ModeCard
                hero
                title={t('Daily #{n}', { n: dayNo })}
                subtitle={t('Done · {total} / {max}. Tap to see your result', { total: today.total.toLocaleString('en-US'), max: (today.rounds.length * MAX_ROUND_POINTS).toLocaleString('en-US') })}
                image={dailyImg}
                delay={0}
                badge={t('✓ Played')}
                onClick={() => go('results')}
              />
            ) : (
              <ModeCard
                hero
                title={t('Daily #{n}', { n: dayNo })}
                subtitle={resumed.length > 0 ? t('Round {n} of {total} is waiting. Same questions for everyone today.', { n: resumed.length + 1, total: dailyTotal }) : t('Same 5 questions for everyone today.')}
                image={dailyImg}
                delay={0}
                cta={resumed.length > 0 ? t('Continue') : t('Play')}
                onClick={() => go('daily')}
              />
            )}
            <div className="grid grid-cols-2 gap-2 lg:gap-5">
              <ModeCard title={t('Practice')} subtitle={t('Endless rounds, your filters')} image={practiceImg} delay={80} onClick={() => go('practice')} />
              <ModeCard
                title={t('Learn')}
                subtitle={t('New to football? {done} of {all} lessons done', { done: learned.length, all: lessons.length })}
                image={learnImage}
                delay={140}
                badge={newPlayer ? t('START HERE') : undefined}
                onClick={() => go('learn')}
              />
              <ModeCard title={t('Transfers')} subtitle={t('Fees, clubs and big-money moves')} collage={banner} delay={200} onClick={() => go('transfers')} />
              <ModeCard
                title={t('Career')}
                cover="/images/season-cover.png"
                subtitle={
                  progress.career
                    ? t('Continue: age {age}', { age: progress.career.age })
                    : progress.careerStats?.best
                      ? t('Best career: {n} points', { n: progress.careerStats.best.toLocaleString('en-US') })
                      : t('A fictional football career, from age 16 to retirement.')
                }
                delay={260}
                onClick={() => go('career')}
              />
            </div>
          </div>
        </div>
      )}

      {view !== 'home' && (
        <div className="fill mx-auto w-full md:max-w-2xl lg:max-w-3xl">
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
            <Results dayNo={dayNo} result={today} streak={streak} previousBest={personalBest(progress.days, key)} onHome={() => go('home')} onPractice={() => go('practice')} />
          )}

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
              link={careerLink}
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
          {view === 'transfers' && <Transfers onExit={() => go('home')} difficulty={difficulty} onDifficulty={setDifficulty} />}
        </div>
      )}

      {view === 'home' && (
        <footer className="mt-auto flex flex-wrap items-center justify-center gap-x-4 pt-2 text-center text-xs text-white/70">
          <button className="inline-flex min-h-11 items-center px-3 underline lg:hidden" onClick={() => go('room')}>
            {t('Play with friends')}
          </button>
          <a className="inline-flex min-h-11 items-center px-3 underline" href={asset('/privacy.html')}>
            {t('Privacy and photo credits')}
          </a>
        </footer>
      )}
    </main>
  )
}
