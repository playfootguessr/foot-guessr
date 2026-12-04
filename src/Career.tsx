import { useEffect, useMemo, useState } from 'react'
import { copy } from './copy'
import { asset } from './lib/asset'
import { MeterBars, Scene } from './Season'
import { ContractCard, Deal, Invest, MoneyReport } from './CareerMoney'
import { track } from './lib/analytics'
import {
  BADGES, type CareerState, type Choices, type CreationOption, addToPantheon, badgesFor, canRetire, careerLink, careerScore, careerShareText,
  clubById, creation, nationalities, nationalityById, overall, dailySeed, defaultChoices, dreamFulfilled, mustRetire, netWorth, withMoney, pantheonEntry, playSeason, randomSetup,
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

type Stats = NonNullable<Progress['careerStats']>
type Phase = 'home' | 'create' | 'play' | 'between' | 'deal' | 'invest' | 'end'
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
function PlayerCard({ career }: { career: CareerState }) {
  const pos = positions.find((p) => p.id === career.position)
  const nat = nationalityById(career.choices.nationality)
  return (
    <div className="card flex items-center gap-3 p-3">
      <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-gold text-[#1b1400]">
        <span dir="ltr" className="text-2xl font-extrabold leading-none">{overall(career.meters)}</span>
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
  const [tab, setTab] = useState<'stats' | 'honours' | 'journey'>('stats')
  const trophies = career.history.flatMap((h) => h.trophies)
  const names: [typeof tab, string][] = [['stats', 'Stats'], ['honours', 'Honours'], ['journey', 'Journey']]
  return (
    <div className="card space-y-3 p-3">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-1" role="tablist">
        {names.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`min-h-11 rounded-lg text-sm font-semibold ${tab === k ? 'bg-white/15 text-white' : 'text-white/60'}`} onClick={() => setTab(k)}>
            {t(label)}
          </button>
        ))}
      </div>
      {tab === 'stats' && (
        <div className="space-y-2">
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

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [phase, i, step])

  const scenarios = useMemo(() => (career && phase === 'play' ? seasonScenarios(career) : []), [career, phase])

  const begin = (start: CareerState) => {
    const c = withMoney(start)
    setCareer(c)
    setLive(c.meters)
    setI(0)
    setPicks([])
    setChosen(null)
    onSave(c)
    setPhase('play')
  }
  const startSetup = (seed: string, setup: Setup, mode: CareerState['mode'], storyId?: string) =>
    begin(startCareer(seed, setup.position, setup.choices, 'harbour-youth', mode, storyId))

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
        </div>
        <PlayerCard career={career} />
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
    )
  }

  // ---------------------------------------------------------------- money between seasons
  if (phase === 'invest') return <Invest career={career} onDone={(c) => begin(c)} />

  // ---------------------------------------------------------------- playing a season
  const s = scenarios[i]
  if (!s) return null
  const done = chosen !== null
  const opt = done ? s.options[chosen] : null
  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-widest text-white/50">
        {t('Age {age}', { age: career.age })} · {club.name} · {t('Moment {n} of {total}', { n: i + 1, total: scenarios.length })}
      </p>
      <PlayerCard career={{ ...career, meters: live }} />
      <MeterBars meters={live} delta={done ? opt?.effects : null} />
      <Scene key={s.id} id={s.scene3d} emoji={s.scene} month={s.month} title={s.title} hue={(i * 61 + 120 + career.age * 7) % 360} />
      <p key={'t' + s.id} className="animate-rise text-base leading-relaxed text-white/90">{s.text}</p>
      <ul className="space-y-2.5">
        {s.options.map((o, n) => {
          const cls = !done ? 'choice' : n === chosen ? (s.knowledge ? (o.correct ? 'choice choice-correct' : 'choice choice-wrong') : 'choice choice-correct') : o.correct ? 'choice choice-correct' : 'choice choice-dim'
          return (
            <li key={n}>
              <button disabled={done} className={`${cls} min-h-14 text-start`} onClick={() => { setChosen(n); setPicks([...picks, n]); setLive(apply(live, o.effects)) }}>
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
              if (i + 1 >= scenarios.length) {
                setCareer(playSeason(career, scenarios, picks))
                setPhase('between')
                return
              }
              setI(i + 1)
              setChosen(null)
            }}
          >
            {i + 1 >= scenarios.length ? t('See my season') : t('Next')}
          </button>
        </section>
      )}
    </div>
  )
}
