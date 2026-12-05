import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { copy } from './copy'
import { asset } from './lib/asset'
import { MeterBars, Scene } from './Season'
import { ContractCard, Deal, Invest, MoneyReport } from './CareerMoney'
import { track } from './lib/analytics'
import {
  BADGES, type CareerScenario, type CareerState, type Choices, type CreationOption, addToPantheon, badgesFor, canRetire, careerLink, careerScore, careerShareText,
  clubById, creation, nationalities, nationalityById, overall, dailySeed, defaultChoices, dreamFulfilled, leagueFor, meterSteps, mustRetire, netWorth, withMoney, pantheonEntry, playSeason, randomSetup,
  STEPS, STEP_HINT, STEP_TITLE, reputationStars, seasonScenarios, startCareer, stories, storyTarget, stageFor,
} from './lib/career'
import type { Negotiation } from './lib/career-money'
import { agentMove, investChoices, money, moveMenu, refuseSale, requestTransfer, signDeal } from './lib/career-moves'
import { t } from './lib/i18n'
import type { Progress } from './lib/progress'
import { newRoomCode } from './lib/rooms'
import { type Meters, apply, positions } from './lib/season'
import { buttonClass, ghostClass } from './rounds/shared'
import { Confetti } from './ui'
import { DRILLS, TRAINING_SKILL, autoPlay, outcomeIndex, skillOf, type Drill, type DrillResult } from './lib/pitch'
import { hasWebGL } from './lib/webgl'
import { ATTRS, DRILL_ATTR, addDrill, attributes, bioOf, careerTotals } from './lib/career-attrs'
import { marketValue } from './lib/career-money'
import { Jiggle } from './Jiggle'
import { LeagueTable, LiveMatch, TacticsBoard, YourResults } from './CareerLeague'
import { ROUNDS, defaultTactic, divisionName, positionOf, roundsAfter, type League, type Style, type Tactic } from './lib/career-league'

// The playable pitch (three.js) loads only when a drill starts.
const PitchGame = lazy(() => import('./pitch/PitchGame'))
const webgl = hasWebGL()

type Stats = NonNullable<Progress['careerStats']>
type Phase = 'home' | 'create' | 'tactics' | 'play' | 'match' | 'between' | 'deal' | 'invest' | 'end' | 'training'
type Setup = { position: string; choices: Choices }

const EMPTY: Stats = { plays: 0, best: 0, badges: [], pantheon: [] }
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n)
const pick = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)]
/** A country flag as a bundled image: Windows has no flag emoji, so letters would show instead. */
function Flag({ id, className = 'h-4 w-6' }: { id: string; className?: string }) {
  return <img src={asset(`/flags/${id}.svg`)} alt="" width={48} height={36} decoding="async" className={`${className} inline-block rounded-[3px] object-cover shadow`} />
}

/** Warm the browser cache with the flag files (small images from our own site), so the nationality step shows them at once. */
export function preloadFlags() {
  for (const n of nationalities) new Image().src = asset(`/flags/${n.id}.svg`)
}

/** The player card: nationality, position, club, overall rating and the two star ratings. */
function PlayerCard({ career, before }: { career: CareerState; /** The card as it was, to animate from (the end of a season). */ before?: CareerState }) {
  const pos = positions.find((p) => p.id === career.position)
  const nat = nationalityById(career.choices.nationality)
  return (
    <div className="card p-3">
      <div className="flex items-center gap-3">
      <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-gold text-[#1b1400]">
        <span dir="ltr" className="text-2xl font-extrabold leading-none"><Jiggle value={overall(career.meters)} from={before && overall(before.meters)} /></span>
        <span className="text-[10px] font-bold uppercase">{t('Overall')}</span>
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate font-bold"><Flag id={nat.id} className="me-1.5 inline-block h-3.5 w-5 align-[-1px]" />{nat.name} · {pos ? t(pos.label) : ''}</p>
        <p className="truncate text-white/60">{clubById(career.clubId).name} · {t('Age {age}', { age: career.age })}</p>
        <p className="flex gap-3 text-xs">
          <span>{t('Reputation')} <span dir="ltr" className="text-gold">{stars(reputationStars(career.meters.rep))}</span></span>
          <span>{t('Potential')} <span dir="ltr" className="text-gold">{stars(career.potential)}</span></span>
        </p>
      </div>
      </div>
      <AttrGrid career={career} before={before} />
      <MoneyStrip career={career} before={before} />
    </div>
  )
}

/** Money is always on screen in a career: what was earned, the cash in hand, and the net worth (cash plus investments). */
function MoneyStrip({ career, before, boxed = false }: { career: CareerState; before?: CareerState; boxed?: boolean }) {
  const items: [string, string, number, number | undefined][] = [
    ['💶', t('Money earned'), career.money, before?.money],
    ['💰', t('Cash'), career.capital ?? 0, before && (before.capital ?? 0)],
    ['📈', t('Net worth'), netWorth(career), before && netWorth(before)],
  ]
  return (
    <div className={`grid grid-cols-3 gap-1 ${boxed ? 'card p-2' : 'mt-2 border-t border-white/10 pt-2'}`} aria-label={t('Money')}>
      {items.map(([icon, label, v, was], n) => (
        <div key={label} className="min-w-0 text-center">
          <p className="truncate text-[10px] font-bold uppercase tracking-wide text-white/50">{icon} {label}</p>
          <p dir="ltr" className={`whitespace-nowrap text-sm font-extrabold tabular-nums ${n === 2 ? 'text-gold' : ''}`}><Jiggle value={v} from={was} format={money} below /></p>
        </div>
      ))}
    </div>
  )
}

const attrColor = (n: number) => (n >= 80 ? '#22c55e' : n >= 65 ? '#a3e635' : n >= 50 ? '#f5c84c' : '#ec6a63')
/** The six attributes as a compact card row: PAC 72, SHO 68 ... */
function AttrGrid({ career, before }: { career: CareerState; before?: CareerState }) {
  const a = attributes(career)
  const b = before && attributes(before)
  return (
    <div className="mt-2 grid grid-cols-6 gap-1 border-t border-white/10 pt-2" dir="ltr">
      {ATTRS.map((x) => (
        <div key={x.key} className="text-center" title={t(x.label)}>
          <p className="text-[10px] font-bold text-white/50">{x.short}</p>
          <p className="text-base font-extrabold tabular-nums leading-tight" style={{ color: attrColor(a[x.key]) }}><Jiggle value={a[x.key]} from={b?.[x.key]} /></p>
        </div>
      ))}
    </div>
  )
}

/** The player profile: build and style, market value, and career numbers like a stats site. */
function Profile({ career }: { career: CareerState }) {
  const bio = bioOf(career.seed, career.position, career.potential)
  const tot = careerTotals(career.history)
  const value = marketValue({ rep: career.meters.rep, form: career.meters.form, age: career.age, potential: career.potential, left: career.contract?.left ?? 1 })
  const cell = (label: string, v: string | number, gold = false) => (
    <div className="rounded-xl bg-white/5 px-2 py-1.5 text-center">
      <p className="text-[10px] font-bold uppercase tracking-wide text-white/50">{label}</p>
      <p dir="ltr" className={`text-base font-extrabold tabular-nums leading-tight ${gold ? 'text-gold' : ''}`}>{v}</p>
    </div>
  )
  return (
    <div className="space-y-2 border-b border-white/10 pb-3">
      <div className="grid grid-cols-3 gap-1.5">
        {cell(t('Height'), `${bio.height} cm`)}
        {cell(t('Weight'), `${bio.weight} kg`)}
        {cell(t('Foot'), t(bio.foot))}
        {cell(t('Weak foot'), '★'.repeat(bio.weakFoot))}
        {cell(t('Skill moves'), '★'.repeat(bio.skillMoves))}
        {cell(t('Value'), money(value), true)}
      </div>
      {tot.seasons > 0 && (
        <div className="grid grid-cols-3 gap-1.5">
          {cell(t('Appearances'), tot.apps)}
          {cell(t('Goals'), tot.goals, true)}
          {cell(t('Assists'), tot.assists)}
          {career.position === 'defender' ? cell(t('Clean sheets'), tot.cleanSheets) : cell(t('Goals per game'), (tot.goals / Math.max(1, tot.apps)).toFixed(2))}
          {cell(t('Avg rating'), tot.rating.toFixed(1), true)}
          {cell(t('Best season'), tot.best.toFixed(1))}
        </div>
      )}
    </div>
  )
}

/** Attributes as bars, plus the record on the pitch. */
function AttrBars({ career }: { career: CareerState }) {
  const a = attributes(career)
  const rec = career.drills ?? {}
  return (
    <div className="space-y-2">
      {ATTRS.map((x) => (
        <div key={x.key}>
          <p className="flex justify-between text-xs font-semibold text-white/70">
            <span>{t(x.label)}</span>
            <span dir="ltr" className="tabular-nums" style={{ color: attrColor(a[x.key]) }}>{a[x.key]}</span>
          </p>
          <div className="score-track mt-1"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${a[x.key]}%`, background: attrColor(a[x.key]) }} /></div>
        </div>
      ))}
      {DRILLS.some((d) => rec[d.id]) && (
        <div className="space-y-1 border-t border-white/10 pt-2 text-sm">
          <p className="eyebrow">{t('On the pitch')}</p>
          {DRILLS.filter((d) => rec[d.id]).map((d) => (
            <p key={d.id} className="flex justify-between">
              <span className="text-white/70">{d.emoji} {t(d.label)}</span>
              <span dir="ltr" className="tabular-nums font-semibold">{rec[d.id]!.made}/{rec[d.id]!.of} · {Math.round((100 * rec[d.id]!.made) / Math.max(1, rec[d.id]!.of))}%</span>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

/** "Carries you / Costs you": which meters a creation option lifts or lowers. */
function Tradeoff({ effects }: { effects: { form: number; fans: number; rep: number } }) {
  const names = { form: 'Form', fans: 'Fans', rep: 'Respect' } as const
  const up = (Object.keys(names) as (keyof typeof names)[]).filter((k) => effects[k] > 0).map((k) => t(names[k]))
  const down = (Object.keys(names) as (keyof typeof names)[]).filter((k) => effects[k] < 0).map((k) => t(names[k]))
  return (
    <span className="mt-1 block text-[11px] font-semibold">
      {up.length > 0 && <span className="block text-[#22c55e]">{t('Carries you')}: {up.join(', ')}</span>}
      {down.length > 0 && <span className="block text-coral">{t('Costs you')}: {down.join(', ')}</span>}
    </span>
  )
}

function Tabs({ career, badges }: { career: CareerState; badges: string[] }) {
  const [tab, setTab] = useState<'stats' | 'attrs' | 'honours' | 'journey'>('stats')
  const trophies = career.history.flatMap((h) => h.trophies)
  const names: [typeof tab, string][] = [['stats', 'Stats'], ['attrs', 'Attributes'], ['honours', 'Honours'], ['journey', 'Journey']]
  return (
    <div className="card space-y-3 p-3">
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-white/5 p-1" role="tablist">
        {names.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`min-h-11 rounded-lg text-sm font-semibold ${tab === k ? 'bg-white/15 text-white' : 'text-white/60'}`} onClick={() => setTab(k)}>
            {t(label)}
          </button>
        ))}
      </div>
      {tab === 'stats' && (
        <div className="space-y-2">
          <Profile career={career} />
          <MeterBars meters={career.meters} />
          <p className="flex justify-between text-sm">
            <span className="text-white/60">{t('Potential')}</span>
            <span dir="ltr" className="text-gold">{stars(career.potential)}</span>
          </p>
          <p className="flex justify-between text-sm">
            <span className="text-white/60">{t('Money earned')}</span>
            <span dir="ltr" className="font-semibold">{money(career.money)}</span>
          </p>
          <p className="flex justify-between text-sm">
            <span className="text-white/60">{t('Net worth')}</span>
            <span dir="ltr" className="font-semibold text-gold">{money(netWorth(career))}</span>
          </p>
        </div>
      )}
      {tab === 'attrs' && <AttrBars career={career} />}
      {tab === 'honours' && (
        <div className="space-y-2 text-sm">
          {trophies.length === 0 && badges.length === 0 && <p className="text-white/60">{t('No honours yet.')}</p>}
          {trophies.length > 0 && <p>🏆 {trophies.map((x) => t(x)).join(' · ')}</p>}
          {badges.map((id) => {
            const b = BADGES.find((x) => x.id === id)
            return b && <p key={id}>{b.emoji} {t(b.label)}</p>
          })}
        </div>
      )}
      {tab === 'journey' && <Journey career={career} />}
    </div>
  )
}

/** After each moment: your results in the matchdays it covered, and the table with who moved. */
function LeagueUpdate({ career, scenarios, picks, tier }: { career: CareerState; scenarios: readonly CareerScenario[]; picks: readonly number[]; tier: number }) {
  const lg = leagueFor(career, scenarios, picks, { holdFinal: true })
  const prev = picks.length > 1 ? leagueFor(career, scenarios, picks.slice(0, -1), { holdFinal: true }).table : undefined
  const from = roundsAfter(picks.length - 1, scenarios.length)
  return (
    <div className="space-y-2 border-t border-white/10 pt-3">
      <p className="eyebrow">{t(lg.name)} · {t('Matchdays {a} to {b}', { a: from + 1, b: lg.played })}</p>
      <YourResults league={lg} from={from} to={lg.played} />
      <LeagueTable league={lg} prev={prev} tier={tier} />
    </div>
  )
}

function Journey({ career }: { career: CareerState }) {
  if (career.history.length === 0) return <p className="text-sm text-white/60">{t('Your story starts now.')}</p>
  return (
    <ul className="space-y-1.5 text-sm">
      {career.history.map((h) => (
        <li key={h.season} className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate">
            <span dir="ltr" className="text-white/50">{h.age}</span> · {clubById(h.clubId).name}
          </span>
          <span dir="ltr" className="shrink-0 tabular-nums text-white/70">
            {h.league && <span className="me-2 text-white/50">#{h.league.pos}</span>}
            {h.stats && <span className="me-2 text-white/50">{h.stats.apps}·{h.stats.goals}⚽·{h.stats.assists}🅰 <span className="text-gold">{h.stats.rating.toFixed(1)}</span></span>}
            {h.trophies.length > 0 && '🏆'.repeat(h.trophies.length) + ' '}+{h.points}
          </span>
        </li>
      ))}
    </ul>
  )
}

export default function Career({
  stats = EMPTY, saved, today, link, onSave, onFinished, onExit, onSeason,
}: {
  stats?: Stats
  saved?: CareerState
  today: string
  /** A friend's challenge link (seed and score). */
  link: { seed: string; score: number } | null
  onSave: (career: CareerState | null) => void
  onFinished: (career: CareerState, stats: Stats) => void
  onExit: () => void
  /** The one-season story, offered from the modes screen. */
  onSeason: () => void
}) {
  // First visit: straight into creating a player. A saved career or a friend's link shows the modes screen first.
  const [phase, setPhase] = useState<Phase>(saved || link ? 'home' : 'create')
  const [fromHome, setFromHome] = useState(!!(saved || link))
  const [career, setCareer] = useState<CareerState | null>(null)
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<Setup>({ position: positions[0].id, choices: defaultChoices() })
  const [i, setI] = useState(0)
  const [picks, setPicks] = useState<number[]>([])
  const [chosen, setChosen] = useState<number | null>(null)
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail' | 'link'>('idle')
  const [newBest, setNewBest] = useState(false)
  /** Meters as the season unfolds: `career.meters` stays at the season's start because `playSeason` replays every pick. */
  const [live, setLive] = useState<Meters>({ form: 50, fans: 50, rep: 50 })
  /** Contract talks in progress, whether a transfer request was granted this summer, offers that were withdrawn, and a one-line note. */
  const [neg, setNeg] = useState<Negotiation | null>(null)
  const [req, setReq] = useState(false)
  const [gone, setGone] = useState<string[]>([])
  const [note, setNote] = useState<string | null>(null)
  /** Filter for the nationality grid. */
  const [q, setQ] = useState('')
  /** The 3D drill being played: a career moment, or training from the modes screen. */
  const [pitch, setPitch] = useState<Drill | null>(null)
  const [drillDone, setDrillDone] = useState<DrillResult | null>(null)
  /** Fixed when a training drill starts, so a re-render never restarts it. */
  const [trainSeed, setTrainSeed] = useState('training')
  /** The season's final table and the card as it stood before the season was banked (the numbers then count to their new values). */
  const [finalLeague, setFinalLeague] = useState<League | null>(null)
  const [before, setBefore] = useState<CareerState | null>(null)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [phase, i, step])

  const scenarios = useMemo(() => (career && (phase === 'play' || phase === 'match') ? seasonScenarios(career) : []), [career, phase])

  const begin = (start: CareerState) => {
    const c = withMoney(start)
    setCareer(c)
    setLive(c.meters)
    setI(0)
    setPicks([])
    setChosen(null)
    setDrillDone(null)
    setFinalLeague(null)
    setBefore(null)
    onSave(c)
    // every season starts at the coach's tactics board
    setPhase('tactics')
  }
  const startSetup = (seed: string, setup: Setup, mode: CareerState['mode'], storyId?: string) =>
    begin(startCareer(seed, setup.position, setup.choices, 'harbour-youth', mode, storyId))

  // ---------------------------------------------------------------- training ground
  if (phase === 'training') {
    return (
      <div className="animate-rise space-y-4">
        <header>
          <h2 className="eyebrow">{t('Training ground')}</h2>
          <p className="mt-1 text-lg font-semibold leading-snug">{t('Practise the moments your career will ask of you. Nothing here counts.')}</p>
        </header>
        <ul className="space-y-2.5">
          {DRILLS.map((d) => (
            <li key={d.id}>
              <button className="choice flex min-h-16 items-center gap-3 text-start" disabled={!webgl} onClick={() => { setTrainSeed(`training:${Math.random()}`); setPitch(d.id) }}>
                <span className="text-3xl">{d.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{t(d.label)}</span>
                  <span className="block text-xs font-normal text-white/60">{t(d.blurb)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {!webgl && <p className="text-sm text-white/60">{t('3D is not available on this device.')}</p>}
        <button className={ghostClass} onClick={() => setPhase('home')}>{t('Back')}</button>
        {pitch && (
          <Suspense fallback={null}>
            <PitchGame drill={pitch} skill={TRAINING_SKILL} seed={trainSeed} onDone={() => setPitch(null)} onExit={() => setPitch(null)} />
          </Suspense>
        )}
      </div>
    )
  }

  // ---------------------------------------------------------------- home
  if (phase === 'home') {
    const dailyDone = stats.dailyDone === today
    return (
      <div className="animate-rise space-y-4">
        <header>
          <h2 className="eyebrow">{t('Career')}</h2>
          <p className="mt-1 text-lg font-semibold leading-snug">{t("From age 16 to retirement, write a footballer's career, season after season. Every choice counts.")}</p>
          <p className="mt-2 text-sm text-white/60">{t('A fictional story. The player is not a real person.')}</p>
          <p className="mt-1 text-sm text-gold">{t('The story is in English for now.')}</p>
        </header>
        {link && (
          <div className="card p-3 text-sm">
            ⚔️ {t('A friend scored {n} in a career. Play the same one and beat it.', { n: link.score.toLocaleString('en-US') })}
            <button className={`${buttonClass} mt-2`} onClick={() => startSetup(link.seed, randomSetup(link.seed), 'free')}>
              {t('Play their career')}
            </button>
          </div>
        )}
        {saved && (
          <button className={buttonClass} onClick={() => begin(saved)}>
            {t('Continue my career')} · {t('Age {age}', { age: saved.age })} · {clubById(saved.clubId).name}
          </button>
        )}
        <button
          className={saved ? ghostClass : buttonClass}
          onClick={() => {
            setStep(0)
            setDraft({ position: positions[0].id, choices: defaultChoices() })
            setPhase('create')
          }}
        >
          {t('Start a new career')}
        </button>
        <button className={ghostClass} disabled={dailyDone} onClick={() => startSetup(dailySeed(today), randomSetup(dailySeed(today)), 'daily')}>
          {dailyDone ? t('Daily career played today ✓') : t('Daily career: the same for everyone')}
        </button>
        <p className="eyebrow">{t('Story mode')}</p>
        <ul className="space-y-2">
          {stories.map((s) => (
            <li key={s.id}>
              <button className="choice flex min-h-16 items-center gap-3 text-start" onClick={() => startSetup(s.seed, { position: s.position, choices: s.choices }, 'story', s.id)}>
                <span className="text-3xl">{s.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{s.name}</span>
                  <span className="block text-xs font-normal text-white/60">{s.blurb}</span>
                  <span dir="ltr" className="block text-xs font-semibold text-gold">{t('Score to beat: {n}', { n: storyTarget(s).toLocaleString('en-US') })}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {(stats.plays > 0 || stats.badges.length > 0) && (
          <section className="card space-y-2 p-4">
            <p className="eyebrow">{t('Panthéon')}</p>
            <p className="text-sm text-white/70">{t('Careers played: {n} · Best score: {best}', { n: stats.plays, best: stats.best.toLocaleString('en-US') })}</p>
            {stats.pantheon.length > 0 && (
              <ol className="space-y-1 text-sm">
                {stats.pantheon.map((p, n) => (
                  <li key={n} className="flex justify-between gap-2">
                    <span>{p.emoji} {t(p.legacy)} <span className="text-white/50">· {t(positions.find((x) => x.id === p.position)?.label ?? p.position)} · {p.years}</span></span>
                    <span dir="ltr" className="tabular-nums text-gold">{p.score.toLocaleString('en-US')}</span>
                  </li>
                ))}
              </ol>
            )}
            {stats.badges.length > 0 && (
              <p className="text-sm">
                {BADGES.filter((b) => stats.badges.includes(b.id)).map((b) => `${b.emoji} ${t(b.label)}`).join(' · ')}
              </p>
            )}
          </section>
        )}
        <button className={ghostClass} onClick={() => setPhase('training')}>⚽ {t('Training ground: penalties, free kicks, dodging shots')}</button>
        <button className={ghostClass} onClick={onSeason}>{t('Play a single season')}</button>
        <button className={ghostClass} onClick={onExit}>{t('Back')}</button>
      </div>
    )
  }

  // ---------------------------------------------------------------- creation
  if (phase === 'create') {
    const key = STEPS[step]
    const finish = (d: Setup) => begin(startCareer(`career:${newRoomCode()}`, d.position, d.choices))
    const next = (d: Setup) => {
      if (step + 1 >= STEPS.length) return finish(d)
      setDraft(d)
      setStep(step + 1)
    }
    const randomise = () => {
      // "Randomise all" starts the career at once
      if (key === 'nationality') return finish(randomSetup(`rnd:${Math.random()}`))
      if (key === 'position') return next({ ...draft, position: pick(positions).id })
      next({ ...draft, choices: { ...draft.choices, [key]: pick<{ id: string }>(creation[key as 'origin' | 'youth' | 'entourage' | 'dream']).id } })
    }
    const options: { id: string; emoji: string; label: string; blurb: string; effects?: { form: number; fans: number; rep: number } }[] =
      key === 'nationality' ? [] : key === 'position' ? positions : (creation[key as 'origin' | 'youth' | 'entourage' | 'dream'] as CreationOption[])
    return (
      <div className="animate-rise space-y-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-white/50">{t('Step {n} of {total}', { n: step + 1, total: STEPS.length })}</p>
        <header>
          <h2 className="text-2xl font-extrabold">{t(STEP_TITLE[key])}</h2>
          <p className="mt-1 text-sm text-white/60">{t(STEP_HINT[key])}</p>
        </header>
        {key === 'nationality' && (
          <div className="space-y-3">
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('Search a country')}
              aria-label={t('Search a country')}
              className="min-h-11 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder:text-white/40"
            />
            {[...new Set(nationalities.map((n) => n.region))].filter((region) => nationalities.some((n) => n.region === region && n.name.toLowerCase().includes(q.trim().toLowerCase()))).map((region) => (
              <div key={region}>
                <p className="eyebrow mb-1.5">{t(region)}</p>
                <ul className="grid grid-cols-3 gap-2">
                  {nationalities.filter((n) => n.region === region && n.name.toLowerCase().includes(q.trim().toLowerCase())).map((n) => (
                    <li key={n.id}>
                      <button className="choice flex min-h-16 w-full flex-col items-center justify-center gap-0.5 p-1.5 text-center" onClick={() => next({ ...draft, choices: { ...draft.choices, nationality: n.id } })}>
                        <Flag id={n.id} className="h-8 w-12" />
                        <span className="text-xs font-bold leading-tight">{n.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        <ul className="space-y-2.5">
          {options.map((o) => (
            <li key={o.id}>
              <button
                className="choice flex min-h-16 items-center gap-3 text-start"
                onClick={() => {
                  if (key === 'position') next({ ...draft, position: o.id })
                  else next({ ...draft, choices: { ...draft.choices, [key]: o.id } })
                }}
              >
                <span className="text-3xl">{o.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{t(o.label)}</span>
                  <span className="block text-xs font-normal text-white/60">{t(o.blurb)}</span>
                  {o.effects && <Tradeoff effects={o.effects} />}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <button className={ghostClass} onClick={randomise}>🎲 {key === 'nationality' ? t('Randomise all') : t('Random')}</button>
        {step === 0 && (
          <button className={ghostClass} onClick={() => { setFromHome(true); setPhase('home') }}>{t('Daily career, stories and Panthéon')}</button>
        )}
        <button className={ghostClass} onClick={() => (step > 0 ? setStep(step - 1) : fromHome ? setPhase('home') : onExit())}>{t('Back')}</button>
      </div>
    )
  }

  if (!career) return null

  // ---------------------------------------------------------------- end
  if (phase === 'end') {
    const sc = careerScore(career)
    const earned = badgesFor(career)
    const story = stories.find((x) => x.id === career.storyId)
    const target = story ? storyTarget(story) : null
    const url = window.location.origin + window.location.pathname
    const cups = career.history.flatMap((h) => h.trophies)
    const dream = creation.dream.find((d) => d.id === career.choices.dream)
    const label: Record<string, string> = { seasons: 'Seasons played', trophies: 'Trophies', knowledge: 'Football rules you got right', money: 'Net worth', dream: 'Childhood dream' }
    return (
      <div className="space-y-4">
        {sc.legacy.min >= 3200 && <Confetti count={60} />}
        <div className="card animate-rise p-5 text-center">
          <p className="eyebrow">{t('Career over')}</p>
          <p className="mt-2 text-6xl">{sc.legacy.emoji}</p>
          <p className="mt-1 text-3xl font-extrabold">{t(sc.legacy.label)}</p>
          <p className="mt-2 text-white/70">{t(sc.legacy.text)}</p>
          <p dir="ltr" className="mt-3 text-4xl font-extrabold text-gold">{sc.total.toLocaleString('en-US')}</p>
          {newBest && <p className="mt-1 text-sm font-semibold text-gold">{t('New personal best!')}</p>}
          {target !== null && (
            <p className="mt-2 text-sm font-semibold">{sc.total >= target ? t('You beat {name}!', { name: story!.name }) : t('{name} scored {n}. Try again.', { name: story!.name, n: target.toLocaleString('en-US') })}</p>
          )}
        </div>
        <section className="card space-y-1.5 p-4">
          <p className="eyebrow">{t('Your score, line by line')}</p>
          {sc.lines.map((l) => (
            <p key={l.key} className="flex justify-between text-sm">
              <span className="text-white/70">
                {l.key === 'dream' ? `${dream?.emoji ?? ''} ${t(dream?.label ?? '')} · ${dreamFulfilled(career) ? t('fulfilled') : t('missed')}` : t(label[l.key])}
              </span>
              <span dir="ltr" className={`tabular-nums font-semibold ${l.points < 0 ? 'text-coral' : ''}`}>{l.points > 0 ? `+${l.points}` : l.points}</span>
            </p>
          ))}
        </section>
        <MoneyReport career={career} />
        <section className="card space-y-2 p-4">
          <p className="eyebrow">{t('Journey')}</p>
          <Journey career={career} />
          {cups.length > 0 && <p className="text-sm">🏆 {cups.map((x) => t(x)).join(' · ')}</p>}
          {earned.length > 0 && <p className="text-sm">{BADGES.filter((b) => earned.includes(b.id)).map((b) => `${b.emoji} ${t(b.label)}`).join(' · ')}</p>}
        </section>
        <button
          className={buttonClass}
          onClick={async () => {
            track('career-shared')
            setCopied((await copy(careerShareText(career, url))) ? 'ok' : 'fail')
          }}
        >
          {copied === 'ok' ? t('✓ Copied! Paste it in WhatsApp') : copied === 'fail' ? t('Could not copy') : t('Share my career')}
        </button>
        {career.mode === 'free' && (
          <button
            className={ghostClass}
            onClick={async () => {
              track('career-shared')
              setCopied((await copy(`${careerShareText(career, careerLink(url, career.seed, sc.total))}`)) ? 'link' : 'fail')
            }}
          >
            {copied === 'link' ? t('✓ Link copied') : t('Challenge a friend')}
          </button>
        )}
        <button className={ghostClass} onClick={() => { setCopied('idle'); setPhase('home') }}>{t('Play another career')}</button>
        <button className={ghostClass} onClick={onExit}>{t('Back')}</button>
      </div>
    )
  }

  const club = clubById(career.clubId)

  // ---------------------------------------------------------------- between seasons
  // ---------------------------------------------------------------- pre-season: the coach's tactics board
  if (phase === 'tactics') {
    const tactic: Tactic = career.tactic ?? defaultTactic(career.position)
    const club = clubById(career.clubId)
    return (
      <div className="animate-rise space-y-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-white/50">
          {t('Age {age}', { age: career.age })} · {club.name}
        </p>
        <div className="card p-4">
          <p className="eyebrow">{t('Pre-season')}</p>
          <p className="mt-1 text-xl font-extrabold">{t('The tactics board')}</p>
          <p className="mt-1 text-sm text-white/70">{t('The coach asks how you want to play this season in the {league}. The shape and the mentality change every result.', { league: t(divisionName(club.tier)) })}</p>
        </div>
        <TacticsBoard position={career.position} tactic={tactic} onChange={(x) => setCareer({ ...career, tactic: x })} />
        <button
          className={buttonClass}
          onClick={() => {
            const c = { ...career, tactic }
            setCareer(c)
            onSave(c)
            setPhase('play')
          }}
        >
          {t('Kick off the season')}
        </button>
      </div>
    )
  }

  // ---------------------------------------------------------------- the last matchday, live
  if (phase === 'match') {
    const lg = leagueFor(career, scenarios, picks, { holdFinal: true })
    const input = {
      seed: career.seed, season: career.season, clubId: career.clubId, position: career.position, tactic: career.tactic ?? defaultTactic(career.position),
      chunks: meterSteps(career.meters, scenarios, picks), of: scenarios.length,
    }
    return (
      <div className="space-y-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-white/50">
          {t(lg.name)} · {t('Matchday {n} of {total}', { n: ROUNDS, total: ROUNDS })} · {t('Position {n}', { n: positionOf(lg.table) })}
        </p>
        <LiveMatch
          input={input}
          league={lg}
          position={career.position}
          onDone={(ht: Style | undefined) => {
            setBefore({ ...career, meters: live })
            setFinalLeague(leagueFor(career, scenarios, picks, { halftime: ht }))
            setCareer(playSeason(career, scenarios, picks, ht))
            setPhase('between')
          }}
        />
      </div>
    )
  }

  if (phase === 'between') {
    const last = career.history[career.history.length - 1]
    const forced = mustRetire(career)
    const retire = () => {
      const stat = {
        plays: stats.plays + 1,
        best: Math.max(stats.best, careerScore(career).total),
        badges: [...new Set([...stats.badges, ...badgesFor(career)])],
        pantheon: addToPantheon(stats.pantheon, pantheonEntry(career)),
        dailyDone: career.mode === 'daily' ? today : stats.dailyDone,
      }
      setNewBest(careerScore(career).total > stats.best && stats.best > 0)
      track('career-finished')
      onFinished(career, stat)
      setPhase('end')
    }
    const afterDeal = (c: CareerState) => {
      setCareer(c)
      setNeg(null)
      setReq(false)
      setGone([])
      setNote(null)
      if (investChoices(c).length > 0) setPhase('invest')
      else begin(c)
    }
    const menu = moveMenu(career, req)
    const options = menu.options.filter((o) => !gone.includes(o.club.id))
    return (
      <div className="animate-rise space-y-4">
        <div className="card p-4 text-center">
          <p className="eyebrow">{t('Season {n} complete', { n: last.season })}</p>
          <p className="mt-1 text-2xl font-extrabold">{clubById(last.clubId).name}</p>
          <p dir="ltr" className="mt-1 text-3xl font-extrabold text-gold">+{last.points}</p>
          {last.trophies.length > 0 && <p className="mt-1 font-semibold">🏆 {last.trophies.map((x) => t(x)).join(' · ')}</p>}
          <p className="mt-1 text-sm text-white/60">{t('Earned {n}', { n: money(last.money) })}</p>
          {last.league && (
            <p className="mt-2 font-semibold">
              {last.league.pos === 1 ? '🏆 ' : ''}{t('Finished {n} of {total} in the {league}', { n: last.league.pos, total: last.league.of, league: t(last.league.name) })}
            </p>
          )}
        </div>
        {last.league?.pos === 1 && <Confetti />}
        {finalLeague && <LeagueTable league={finalLeague} tier={clubById(last.clubId).tier} final />}
        <PlayerCard career={career} before={before ?? undefined} />
        <p className="text-sm font-semibold text-white/70">{t(stageFor(career.age).label)}</p>
        <Tabs career={career} badges={badgesFor(career)} />
        {forced ? (
          <button className={buttonClass} onClick={retire}>{t('Retire')}</button>
        ) : (
          <>
            <ContractCard career={career} />
            <p className="eyebrow">{menu.expired ? t('Your contract is over. Renew, or sign for another club.') : t('Where next?')}</p>
            {menu.pushed && <p className="text-sm font-semibold text-gold" role="status">{t('Your club accepted a bid and wants you to go.')}</p>}
            {note && <p className="text-sm font-semibold text-gold" role="status">{t(note)}</p>}
            <ul className="space-y-2.5">
              {options.map((o) => (
                <li key={o.kind + o.club.id}>
                  <button
                    className="choice flex min-h-14 items-center justify-between gap-3 text-start"
                    onClick={() => {
                      if (o.deal) {
                        setNeg(o.deal)
                        setPhase('deal')
                      } else afterDeal(career)
                    }}
                  >
                    <span className="min-w-0">
                      <span className="block font-bold">{o.kind === 'renew' ? t('Renew with {club}', { club: o.club.name }) : o.club.name}</span>
                      <span className="block text-xs font-normal text-white/60">
                        {o.kind === 'stay' ? t('Seasons left: {n}', { n: career.contract?.left ?? 0 }) : o.kind === 'bid' ? t('Bid: {fee}', { fee: money(o.fee) }) : o.kind === 'free' ? t('Free transfer') : t('Renewal')}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-normal text-white/60">{o.kind === 'stay' ? t('Stay') : t('Offer')} · <span dir="ltr" className="text-gold">{stars(o.club.tier)}</span></span>
                  </button>
                </li>
              ))}
            </ul>
            <button className={buttonClass} onClick={() => afterDeal(agentMove(career, req).state)}>{t('Let my agent decide')}</button>
            {menu.pushed && <button className={ghostClass} onClick={() => afterDeal(refuseSale(career))}>{t('Refuse the sale')}</button>}
            {!menu.expired && !req && !note && (
              <button
                className={ghostClass}
                onClick={() => {
                  const r = requestTransfer(career)
                  setCareer(r.state)
                  setReq(r.granted)
                  setNote(r.granted ? 'Request granted. Clubs are calling.' : 'Request refused. The dressing room is cold.')
                }}
              >
                {t('Ask to leave')}
              </button>
            )}
            {canRetire(career) && <button className={ghostClass} onClick={retire}>{t('Hang up the boots')}</button>}
          </>
        )}
      </div>
    )
  }

  // ---------------------------------------------------------------- contract talks
  if (phase === 'deal' && neg) {
    return (
      <div className="space-y-3">
      <MoneyStrip career={career} boxed />
      <Deal
        career={career}
        neg={neg}
        onChange={setNeg}
        onBack={() => {
          setGone(neg.status === 'withdrawn' ? [...gone, neg.clubId] : gone)
          setNeg(null)
          setPhase('between')
        }}
        onSign={(n) => {
          const signed = signDeal(career, n)
          setCareer(signed)
          setNeg(null)
          setReq(false)
          setGone([])
          setNote(null)
          if (investChoices(signed).length > 0) setPhase('invest')
          else begin(signed)
        }}
      />
      </div>
    )
  }

  // ---------------------------------------------------------------- money between seasons
  if (phase === 'invest')
    return (
      <div className="space-y-3">
        <MoneyStrip career={career} boxed />
        <Invest career={career} onDone={(c) => begin(c)} />
      </div>
    )

  // ---------------------------------------------------------------- playing a season
  const s = scenarios[i]
  if (!s) return null
  const done = chosen !== null
  const opt = done ? s.options[chosen] : null
  const attrs = attributes({ ...career, meters: live })
  const skill = skillOf(live, club.tier, career.position, s.play ? attrs[DRILL_ATTR[s.play]] : 65)
  const choose = (n: number) => {
    setChosen(n)
    setPicks([...picks, n])
    setLive(apply(live, s.options[n].effects))
  }
  /** A drill's result picks the moment's outcome: the best one for a great result, the worst for a poor one. */
  const settle = (r: DrillResult) => {
    setPitch(null)
    setDrillDone(r)
    setCareer({ ...career, drills: addDrill(career.drills, r) })
    choose(outcomeIndex(r))
  }
  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-widest text-white/50">
        {t('Age {age}', { age: career.age })} · {club.name} · {t('Moment {n} of {total}', { n: i + 1, total: scenarios.length })}
      </p>
      <PlayerCard career={{ ...career, meters: live }} />
      <MeterBars meters={live} delta={done ? opt?.effects : null} />
      {/* while a drill is open its full-screen pitch is the only 3D drawn: the scene card is taken away meanwhile */}
      {pitch ? <div className="h-40 min-[400px]:h-52" /> : <Scene key={s.id} id={s.scene3d} emoji={s.scene} month={s.month} title={s.title} hue={(i * 61 + 120 + career.age * 7) % 360} />}
      <p key={'t' + s.id} className="animate-rise text-base leading-relaxed text-white/90">{s.text}</p>
      {s.play && !done && (
        <section className="card space-y-3 p-4">
          <p className="eyebrow">{DRILLS.find((d) => d.id === s.play)?.emoji} {t(DRILLS.find((d) => d.id === s.play)?.label ?? '')}</p>
          <p className="text-sm text-white/70">{t(DRILLS.find((d) => d.id === s.play)?.blurb ?? '')} {t('Your form makes your shots truer and your reflexes sharper; a bigger club means a better keeper and faster shooters.')}</p>
          <button className={buttonClass} onClick={() => (webgl ? setPitch(s.play!) : settle(autoPlay(s.play!, skill, `${career.seed}:${career.season}:${s.id}`)))}>
            {webgl ? t('Step onto the pitch') : t('Play it out')}
          </button>
        </section>
      )}
      {pitch && s.play && (
        <Suspense fallback={null}>
          <PitchGame drill={pitch} skill={skill} seed={`${career.seed}:${career.season}:${s.id}`} title={s.title} onDone={(r) => settle(r)} />
        </Suspense>
      )}
      <ul className={`space-y-2.5 ${s.play && !done ? 'hidden' : ''}`}>
        {s.options.map((o, n) => {
          const cls = !done ? 'choice' : n === chosen ? (s.knowledge ? (o.correct ? 'choice choice-correct' : 'choice choice-wrong') : 'choice choice-correct') : o.correct ? 'choice choice-correct' : 'choice choice-dim'
          return (
            <li key={n}>
              <button disabled={done} className={`${cls} min-h-14 text-start`} onClick={() => choose(n)}>
                {o.text}
              </button>
            </li>
          )
        })}
      </ul>
      {done && opt && (
        <section className="card scroll-mb-6 animate-rise space-y-2 p-4" ref={(el) => el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}>
          {s.play && drillDone && (
            <p dir="ltr" className="display text-3xl text-gold">{drillDone.made}/{drillDone.of}</p>
          )}
          <p className="font-semibold">{opt.result}</p>
          {s.knowledge && <p className="text-sm text-gold">💡 {s.knowledge}</p>}
          <LeagueUpdate career={career} scenarios={scenarios} picks={picks} tier={club.tier} />
          <button
            className={`${buttonClass} mt-3`}
            onClick={() => {
              if (i + 1 >= scenarios.length) {
                setPhase('match')
                return
              }
              setI(i + 1)
              setChosen(null)
              setDrillDone(null)
            }}
          >
            {i + 1 >= scenarios.length ? t('Final matchday: play it live') : t('Next')}
          </button>
        </section>
      )}
    </div>
  )
}
