import { lazy, Suspense, useState } from 'react'
import { t } from './lib/i18n'
import { track } from './lib/analytics'
import { DRILLS, TRAINING_SKILL, type DrillResult } from './lib/pitch'
import { drillOfDay, drillSeed, drillShareText, drillSquares } from './lib/daily-drill'
import type { DrillDay } from './lib/progress'
import { buttonClass, ghostClass } from './rounds/shared'

const PitchGame = lazy(() => import('./pitch/PitchGame'))

const nextDay = (key: string) => new Date(Date.parse(key + 'T00:00:00Z') + 86_400_000).toISOString().slice(0, 10)

/**
 * Today's drill: one 3D drill a day, the same for everyone (lib/daily-drill.ts). The first finished try is saved and
 * shared like the Daily; leaving mid-drill saves nothing, so you can start again.
 */
export default function DailyDrill({ today, dayNo, played, streak, onDone, onExit }: { today: string; dayNo: number; played?: DrillDay; streak: number; onDone: (r: DrillResult) => void; onExit: () => void }) {
  const drill = drillOfDay(today)
  const info = DRILLS.find((d) => d.id === drill)!
  const [playing, setPlaying] = useState(false)
  const [copied, setCopied] = useState(false)

  if (playing && !played)
    return (
      <Suspense fallback={<p className="py-10 text-center text-white/65">{t('Loading…')}</p>}>
        <PitchGame
          drill={drill}
          skill={TRAINING_SKILL} // everyone plays with the same skill: no career form, no club
          seed={drillSeed(today)}
          title={t("Today's drill #{n}", { n: dayNo })}
          onDone={(r) => {
            setPlaying(false)
            track('drill-daily-finished')
            onDone(r)
          }}
          onExit={() => setPlaying(false)}
        />
      </Suspense>
    )

  if (!played)
    return (
      <section className="card animate-rise space-y-4 p-5 text-center">
        <p className="eyebrow">{t("Today's drill #{n}", { n: dayNo })}</p>
        <p className="text-6xl" aria-hidden="true">{info.emoji}</p>
        <h2 className="display text-3xl">{t(info.label)}</h2>
        <p className="text-white/75">{t(info.blurb)}</p>
        <p className="text-sm text-white/60">{t('One try counts. The same drill for everyone today.')}</p>
        <button className={buttonClass} onClick={() => setPlaying(true)}>{t('Play')}</button>
        <button className={ghostClass} onClick={onExit}>{t('Home')}</button>
      </section>
    )

  const r: DrillResult = { drill: played.drill, made: played.made, of: played.of, score: played.score }
  const tomorrow = DRILLS.find((d) => d.id === drillOfDay(nextDay(today)))!
  const share = async () => {
    track('drill-daily-shared')
    const text = drillShareText(dayNo, r, window.location.origin + window.location.pathname, streak, t('🔥 {streak}-day streak', { streak }))
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      window.prompt(t('Copy your result:'), text)
    }
  }
  return (
    <section className="card animate-rise space-y-4 p-5 text-center">
      <p className="eyebrow">{t("Today's drill #{n}", { n: dayNo })} · {t(DRILLS.find((d) => d.id === played.drill)!.label)}</p>
      <p dir="ltr" className="display text-6xl text-gold">{played.made}/{played.of}</p>
      <p className="text-3xl tracking-widest" dir="ltr">{drillSquares(played)}</p>
      <p className="text-sm text-white/70">{t('Score: {n}/100', { n: played.score })}</p>
      {streak >= 2 && <p className="font-semibold text-gold">{t('🔥 {streak}-day streak', { streak })}</p>}
      <button className={buttonClass} onClick={share}>{copied ? t('Copied!') : t('Share result')}</button>
      <p className="text-sm text-white/60">{t('Tomorrow: {drill}', { drill: `${tomorrow.emoji} ${t(tomorrow.label)}` })}</p>
      <button className={ghostClass} onClick={onExit}>{t('Home')}</button>
    </section>
  )
}
