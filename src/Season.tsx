import { Suspense, lazy, useEffect, useState } from 'react'
import { copy } from './copy'
import { getLang, t } from './lib/i18n'
import { track } from './lib/analytics'
import { type Meters, apply, endingFor, endings, knowledgeScore, knowledgeTotal, positions, scenarios, shareText } from './lib/season'
import { buttonClass, ghostClass } from './rounds/shared'
import { Confetti } from './ui'

// The 3D scenes (three.js) load only when the season opens; phones without WebGL keep the flat scene card.
const Scene3D = lazy(() => import('./season3d/Scene3D'))
const webgl = (() => {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
})()

const METERS: { key: keyof Meters; label: string; icon: string; color: string }[] = [
  { key: 'form', label: 'Form', icon: '⚡', color: '#22c55e' },
  { key: 'fans', label: 'Fans', icon: '❤️', color: '#ec6a63' },
  { key: 'rep', label: 'Respect', icon: '🛡️', color: '#5b8cff' },
]

export function MeterBars({ meters, delta }: { meters: Meters; delta?: Meters | null }) {
  return (
    <div className="card grid grid-cols-3 gap-3 p-3">
      {METERS.map((m) => {
        const d = delta?.[m.key] ?? 0
        return (
          <div key={m.key}>
            <p className="flex items-center justify-between text-xs font-semibold text-white/70">
              <span>
                {m.icon} {t(m.label)}
              </span>
              <span dir="ltr" className="tabular-nums text-white">
                {meters[m.key]}
                {d !== 0 && (
                  <span key={d} className="animate-pop ms-1 font-bold" style={{ color: d > 0 ? '#22c55e' : '#ec6a63' }}>
                    {d > 0 ? `+${d}` : d}
                  </span>
                )}
              </span>
            </p>
            <div className="score-track mt-1">
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${meters[m.key]}%`, background: m.color }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** The scene card: a gradient stage with a floating emoji, tilted slightly in 3D and settling flat on arrival. */
export function Scene({ id, emoji, month, title, hue }: { id?: string; emoji: string; month: string; title: string; hue: number }) {
  const [flat, setFlat] = useState(false)
  useEffect(() => {
    const id = requestAnimationFrame(() => setFlat(true))
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <div style={{ perspective: 800 }}>
      <div
        className="relative flex h-64 items-end sm:h-80 overflow-hidden rounded-3xl border border-white/10 p-4 transition-transform duration-700 ease-out"
        style={{
          background: `radial-gradient(circle at 70% 20%, hsl(${hue} 70% 40% / .55), transparent 60%), linear-gradient(160deg, hsl(${hue} 45% 18%), #0b1020)`,
          transform: flat ? 'rotateX(0deg)' : 'rotateX(14deg) translateY(10px)',
        }}
      >
        {webgl && id ? (
          <div className="absolute inset-0" aria-hidden="true">
            <Suspense fallback={null}>
              <Scene3D id={id} />
            </Suspense>
            <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 to-transparent" />
          </div>
        ) : (
          <span aria-hidden="true" className="season-float absolute end-5 top-3 text-7xl drop-shadow-[0_10px_18px_rgba(0,0,0,.5)]">
            {emoji}
          </span>
        )}
        <div className="relative">
          <p className="eyebrow">{t(month)}</p>
          <p className="text-2xl font-extrabold leading-tight">{title}</p>
        </div>
      </div>
    </div>
  )
}

export default function Season({ best, onFinished, onExit, onCareer }: { best?: string; onFinished: (endingId: string) => void; onExit: () => void; onCareer?: () => void }) {
  const [pos, setPos] = useState<number | null>(null)
  const [i, setI] = useState(0)
  const [meters, setMeters] = useState<Meters>({ form: 50, fans: 50, rep: 50 })
  const [picks, setPicks] = useState<number[]>([])
  const [chosen, setChosen] = useState<number | null>(null)
  const [delta, setDelta] = useState<Meters | null>(null)
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle')
  const lang = getLang()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [i, pos])

  const restart = () => {
    setPos(null)
    setI(0)
    setPicks([])
    setChosen(null)
    setDelta(null)
    setCopied('idle')
  }

  if (pos === null) {
    const bestEnding = endings.find((e) => e.id === best)
    return (
      <div className="animate-rise space-y-4">
        <header>
          <h2 className="eyebrow">{t('One season')}</h2>
          <p className="mt-1 text-lg font-semibold leading-snug">
            {t('Ten moments, one season. Every choice changes your form, your fans and your respect.')}
          </p>
          <p className="mt-2 text-sm text-white/60">{t('A fictional story. The player is not a real person.')}</p>
          {lang === 'ar' && <p className="mt-1 text-sm text-gold">{t('The story is in English for now.')}</p>}
          {bestEnding && (
            <p className="mt-2 inline-block rounded-full bg-gold/15 px-3 py-1 text-sm font-semibold text-gold">
              {t('Your best ending: {ending}', { ending: `${bestEnding.emoji} ${bestEnding.label}` })}
            </p>
          )}
        </header>
        {onCareer && (
          <button className={buttonClass} onClick={onCareer}>
            {t('Play a full career')} →
          </button>
        )}
        <p className="eyebrow">{t('Choose your position')}</p>
        <ul className="space-y-2.5">
          {positions.map((p, n) => (
            <li key={p.id} className="animate-rise" style={{ animationDelay: `${n * 60}ms` }}>
              <button
                className="choice flex min-h-16 items-center gap-3 text-start"
                onClick={() => {
                  setPos(n)
                  setMeters(positions[n].start)
                }}
              >
                <span className="text-3xl">{p.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{t(p.label)}</span>
                  <span className="block text-xs font-normal text-white/60">{t(p.blurb)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <button className={ghostClass} onClick={onExit}>
          {t('Back')}
        </button>
      </div>
    )
  }

  if (i >= scenarios.length) {
    const e = endingFor(meters)
    const url = window.location.origin + window.location.pathname
    const know = knowledgeScore(picks)
    return (
      <div className="space-y-4">
        {e.id === 'legend' && <Confetti count={60} />}
        <div className="card animate-rise p-5 text-center">
          <p className="eyebrow">{t('Season over')}</p>
          <p className="mt-2 text-6xl">{e.emoji}</p>
          <p className="mt-1 text-3xl font-extrabold">{t(e.label)}</p>
          <p className="mt-2 text-white/70">{t(e.text)}</p>
          <p className="mt-3 text-sm font-semibold text-gold">{t('Football rules you got right: {n} of {total}', { n: know, total: knowledgeTotal })}</p>
        </div>
        <MeterBars meters={meters} />
        <button
          className={buttonClass}
          onClick={async () => {
            track('season-shared')
            setCopied((await copy(shareText(e, meters, url))) ? 'ok' : 'fail')
          }}
        >
          {copied === 'ok' ? t('✓ Copied! Paste it in WhatsApp') : copied === 'fail' ? t('Could not copy') : t('Share my season')}
        </button>
        <button className={ghostClass} onClick={restart}>
          {t('Play another season')}
        </button>
        <button className={ghostClass} onClick={onExit}>
          {t('Back')}
        </button>
      </div>
    )
  }

  const s = scenarios[i]
  const done = chosen !== null
  const opt = done ? s.options[chosen] : null
  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-widest text-white/50">
        {t('Moment {n} of {total}', { n: i + 1, total: scenarios.length })} · {t(positions[pos].label)}
      </p>
      <MeterBars meters={meters} delta={delta} />
      <Scene key={s.id} id={s.id} emoji={s.scene} month={s.month} title={s.title} hue={(i * 37 + 200) % 360} />
      <p key={'t' + s.id} className="animate-rise text-base leading-relaxed text-white/90">
        {s.text}
      </p>
      <ul className="space-y-2.5">
        {s.options.map((o, n) => {
          const cls = !done ? 'choice' : n === chosen ? (s.knowledge ? (o.correct ? 'choice choice-correct' : 'choice choice-wrong') : 'choice choice-correct') : o.correct ? 'choice choice-correct' : 'choice choice-dim'
          return (
            <li key={n}>
              <button
                disabled={done}
                className={`${cls} min-h-14 text-start`}
                onClick={() => {
                  setChosen(n)
                  setDelta(o.effects)
                  setMeters(apply(meters, o.effects))
                  setPicks([...picks, n])
                }}
              >
                {o.text}
              </button>
            </li>
          )
        })}
      </ul>
      {done && opt && (
        <section className="card scroll-mb-6 animate-rise space-y-2 p-4" ref={(el) => el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}>
          <p className="font-semibold">{opt.result}</p>
          {s.knowledge && <p className="text-sm text-gold">💡 {s.knowledge}</p>}
          <button
            className={`${buttonClass} mt-3`}
            onClick={() => {
              const last = i + 1 >= scenarios.length
              if (last) {
                const end = endingFor(meters)
                track('season-finished')
                onFinished(end.id)
              }
              setI(i + 1)
              setChosen(null)
              setDelta(null)
            }}
          >
            {i + 1 >= scenarios.length ? t('See my season') : t('Next')}
          </button>
        </section>
      )}
    </div>
  )
}
