import ModeCard from './ModeCard'
import { Facts, NextDaily, RotatingLine } from './HomeLive'
import { t } from './lib/i18n'
import { lessons } from './lib/learn'
import { matches } from './lib/data'
import { MAX_ROUND_POINTS } from './lib/timing'
import type { ReactNode } from 'react'
import type { Question, MatchImage } from './types'
import type { CareerState } from './lib/career'
import type { DayResult, Progress } from './lib/progress'

type View = 'home' | 'daily' | 'results' | 'practice' | 'transfers' | 'learn' | 'room' | 'season' | 'career'

/** The home screen: today's Daily card, the other modes and the streak line. */
export default function Home({
  daily,
  dayNo,
  today,
  streak,
  resumed,
  challengeNote,
  dailyImg,
  practiceImg,
  learnImage,
  banner,
  learnedCount,
  newPlayer,
  career,
  careerStats,
  go,
}: {
  daily: { questions: Question[] } | { error: string }
  dayNo: number
  today: DayResult | undefined
  streak: { current: number; best: number }
  /** Rounds already answered in today's unfinished Daily. */
  resumed: number
  challengeNote: ReactNode
  dailyImg?: MatchImage
  practiceImg?: MatchImage
  learnImage?: MatchImage
  banner: { file: string; author: string; license: string }[]
  learnedCount: number
  newPlayer: boolean
  career: CareerState | undefined
  careerStats: Progress['careerStats']
  go: (to: View) => void
}) {
  const dailyTotal = 'questions' in daily ? daily.questions.length : 5
  return (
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
            subtitle={resumed > 0 ? t('Round {n} of {total} is waiting. Same questions for everyone today.', { n: resumed + 1, total: dailyTotal }) : t('Same 5 questions for everyone today.')}
            image={dailyImg}
            delay={0}
            cta={resumed > 0 ? t('Continue') : t('Play')}
            onClick={() => go('daily')}
          />
        )}
        <div className="grid grid-cols-2 gap-2 lg:gap-5">
          <ModeCard title={t('Practice')} subtitle={t('Endless rounds, your filters')} image={practiceImg} delay={80} onClick={() => go('practice')} />
          <ModeCard
            title={t('Learn')}
            subtitle={t('New to football? {done} of {all} lessons done', { done: learnedCount, all: lessons.length })}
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
              career
                ? t('Continue: age {age}', { age: career.age })
                : careerStats?.best
                  ? t('Best career: {n} points', { n: careerStats.best.toLocaleString('en-US') })
                  : t('A fictional football career, from age 16 to retirement.')
            }
            delay={260}
            onClick={() => go('career')}
          />
        </div>
      </div>
    </div>
  )
}
