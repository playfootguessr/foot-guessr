import { useMemo } from 'react'
import { DAILY_BADGES } from './lib/badges'
import { dayNumber } from './lib/daily'
import { t } from './lib/i18n'
import { ROUND_LABELS } from './lib/practice'
import type { DayResult } from './lib/progress'
import { MAX_ROUND_POINTS } from './lib/timing'
import { dailyStats } from './lib/stats'
import { scoreColorOf } from './lib/scoreColor'
import { ActionBar, buttonClass } from './rounds/shared'
import { StreakPill } from './ui'

const DAY_MS = 86_400_000
const label = (day: string) => new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** Best share of the possible total as a colour band, for the calendar cells. */
const cellColor = (total: number, rounds: number) => scoreColorOf((total / Math.max(1, rounds * MAX_ROUND_POINTS)) * 1000)

/**
 * Daily history and stats. The whole screen is a fixed-height panel: the summary stays put and the
 * calendar, accuracy bars and the list of days scroll inside it (the page itself never scrolls).
 */
export default function Stats({ days, today, badges, onExit }: { days: Record<string, DayResult>; today: string; badges: string[]; onExit: () => void }) {
  const s = useMemo(() => dailyStats(days, today), [days, today])
  const earned = new Set(badges)
  // The last 5 weeks, oldest first, ending today.
  const todayN = Math.round(Date.parse(today + 'T00:00:00Z') / DAY_MS)
  const cells = Array.from({ length: 35 }, (_, i) => new Date((todayN - 34 + i) * DAY_MS).toISOString().slice(0, 10))

  const tile = (value: string, name: string) => (
    <div className="card p-2 text-center">
      <p className="display text-2xl" dir="ltr">{value}</p>
      <p className="text-xs text-cream/75">{name}</p>
    </div>
  )

  return (
    <div className="round-shell stats-panel animate-rise">
      <h1 ref={(el) => el?.focus({ preventScroll: true })} tabIndex={-1} className="eyebrow outline-none">
        {t('Daily history and stats')}
      </h1>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-2" tabIndex={0} role="region" aria-label={t('Daily history and stats')}>
        {s.played === 0 ? (
          <p className="card p-4 text-cream/80">{t('No Daily played yet. Your history will appear here after your first game.')}</p>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-2">
              {tile(String(s.played), t('Played'))}
              {tile(s.best.toLocaleString('en-US'), t('Best'))}
              {tile(s.average.toLocaleString('en-US'), t('Average'))}
              {tile(`${s.streak.current}/${s.streak.best}`, t('Streak / best'))}
            </div>
            <StreakPill streak={s.streak} />

            <section aria-label={t('Last 5 weeks')}>
              <h2 className="eyebrow mb-1.5">{t('Last 5 weeks')}</h2>
              <div dir="ltr" className="grid grid-cols-7 gap-1">
                {cells.map((d) => {
                  const r = days[d]
                  return (
                    <span
                      key={d}
                      title={`${label(d)}${r ? ` · ${r.total}` : ''}`}
                      aria-label={r ? `${label(d)}: ${r.total}` : undefined}
                      className="h-5 rounded-md border border-cream/10"
                      style={{ background: r ? cellColor(r.total, r.rounds.length) : 'rgba(246,240,224,0.05)', outline: d === today ? '2px solid #f6f0e0' : undefined, outlineOffset: 1 }}
                    />
                  )
                })}
              </div>
            </section>

            <section>
              <h2 className="eyebrow mb-1.5">{t('Badges')}</h2>
              <ul className="grid grid-cols-2 gap-1.5">
                {DAILY_BADGES.map((b) => (
                  <li key={b.id} className={`chip ${earned.has(b.id) ? 'chip-gold' : 'opacity-60'} !rounded-xl !py-1.5`} title={t(b.blurb)}>
                    <span aria-hidden="true">{earned.has(b.id) ? b.icon : '🔒'}</span>
                    <span className="min-w-0 leading-tight">{t(b.label)}</span>
                    <span className="sr-only">{earned.has(b.id) ? t('Earned') : t('Locked')}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h2 className="eyebrow mb-1.5">{t('Accuracy by round type')}</h2>
              <ul className="space-y-1.5">
                {s.byType.map((b) => (
                  <li key={b.type} className="flex items-center gap-2 text-sm">
                    <span className="w-28 shrink-0 text-xs text-cream/85">{t(ROUND_LABELS[b.type])}</span>
                    <span className="score-track flex-1" role="img" aria-label={`${Math.round(b.accuracy * 100)}%`}>
                      <span className="score-fill block" style={{ width: `${Math.round(b.accuracy * 100)}%`, background: scoreColorOf(b.accuracy * 1000) }} />
                    </span>
                    <span dir="ltr" className="w-10 shrink-0 text-end text-xs font-bold">{Math.round(b.accuracy * 100)}%</span>
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h2 className="eyebrow mb-1.5">{t('All days')}</h2>
              <ol className="space-y-1.5">
                {s.history.map((h) => (
                  <li key={h.day} className="card flex items-center gap-3 px-3 py-2" style={{ borderInlineStart: `4px solid ${cellColor(h.total, h.rounds)}` }}>
                    <span dir="ltr" className="w-14 shrink-0 text-sm font-semibold">{label(h.day)}</span>
                    <span dir="ltr" className="text-xs text-cream/70">#{dayNumber(h.day)}</span>
                    <span dir="ltr" className="ms-auto text-sm tracking-tight" aria-hidden="true">{h.squares}</span>
                    <span dir="ltr" className="display w-16 text-end text-xl">{h.total.toLocaleString('en-US')}</span>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}
      </div>
      <ActionBar>
        <button className={buttonClass} onClick={onExit}>
          {t('Back')}
        </button>
      </ActionBar>
    </div>
  )
}
