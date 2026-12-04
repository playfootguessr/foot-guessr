import { useEffect, useMemo, useState } from 'react'
import { Jiggle } from './Jiggle'
import {
  FORMATIONS, STYLES, YOU, formationOf, keyMatch, type League, type LeagueInput, type MatchEvent, type Row, type Style, type Tactic,
} from './lib/career-league'
import { t } from './lib/i18n'
import { buttonClass } from './rounds/shared'

/**
 * The season as a simulation, on screen: the coach's tactics board, the division table, your results between the
 * moments, and the last matchday played live with a half-time team talk. Rules in lib/career-league.ts.
 * None of this sits inside a blurred card: the moving dots would make the browser redo the blur every frame.
 */

const GRASS = '#14532d'
const LINE = 'rgba(255,255,255,0.5)'

function VerticalPitch() {
  return (
    <g fill="none" stroke={LINE} strokeWidth={0.45}>
      {Array.from({ length: 10 }, (_, i) => <rect key={i} x={0} y={i * 10} width={68} height={10} fill={i % 2 ? 'rgba(255,255,255,0.035)' : 'none'} stroke="none" />)}
      <rect x={2} y={2} width={64} height={96} />
      <line x1={2} y1={50} x2={66} y2={50} />
      <circle cx={34} cy={50} r={8} />
      <rect x={15} y={2} width={38} height={15} />
      <rect x={15} y={83} width={38} height={15} />
      <rect x={25} y={2} width={18} height={5.5} />
      <rect x={25} y={92.5} width={18} height={5.5} />
    </g>
  )
}

/** The coach's board: pick the shape and the mentality; your own spot glows. */
export function TacticsBoard({ position, tactic, onChange }: { position: string; tactic: Tactic; onChange: (t: Tactic) => void }) {
  const f = formationOf(tactic.formation)
  const you = f.you[position]
  const sign = (n: number) => (n > 0 ? `+${n}` : String(n))
  return (
    <div className="space-y-3">
      <div className="mx-auto max-w-[280px] overflow-hidden rounded-2xl border border-white/15 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)]" style={{ background: GRASS }}>
        <svg viewBox="0 0 68 100" className="block w-full" role="img" aria-label={t('Tactics board')}>
          <VerticalPitch />
          {f.spots.map(([x, y], i) => (
            <g key={i} className="dot-move" style={{ transform: `translate(${x * 0.68}px, ${100 - y}px)` }}>
              {i === you && <circle key={tactic.formation} r={3.2} className="you-ring" fill="none" stroke="#f5c84c" strokeWidth={0.8} />}
              <circle r={2.9} fill={i === you ? '#f5c84c' : i === 0 ? '#38bdf8' : '#f8fafc'} stroke="#052e16" strokeWidth={0.6} />
              {i === you && <text y={-4.4} textAnchor="middle" fontSize={3.4} fontWeight={800} fill="#f5c84c">{t('You')}</text>}
            </g>
          ))}
        </svg>
      </div>
      <p className="eyebrow">{t('Formation')}</p>
      <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={t('Formation')}>
        {FORMATIONS.map((x) => {
          const fit = Math.max(1, Math.min(4, (x.fit[position] ?? 0) + 1))
          const on = x.id === tactic.formation
          return (
            <button key={x.id} role="radio" aria-checked={on} onClick={() => onChange({ ...tactic, formation: x.id })}
              className={`min-h-14 rounded-xl border px-1 text-center transition ${on ? 'border-gold bg-gold/15' : 'border-white/15 bg-white/5'}`}>
              <span dir="ltr" className="block text-sm font-extrabold">{x.id}</span>
              <span dir="ltr" className="block text-[10px] text-gold">{'★'.repeat(fit)}</span>
            </button>
          )
        })}
      </div>
      <p className="text-xs text-white/60">
        {t('Stars: how well the shape suits you.')} <span className="font-semibold text-white/80">{t('Attack {a} · Defence {d}', { a: sign(f.att), d: sign(f.def) })}</span>
      </p>
      <p className="eyebrow">{t('Mentality')}</p>
      <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={t('Mentality')}>
        {STYLES.map((s) => {
          const on = s.id === tactic.style
          return (
            <button key={s.id} role="radio" aria-checked={on} onClick={() => onChange({ ...tactic, style: s.id })}
              className={`rounded-xl border p-2 text-start transition ${on ? 'border-gold bg-gold/15' : 'border-white/15 bg-white/5'}`}>
              <span className="block text-sm font-bold">{s.emoji} {t(s.label)}</span>
              <span className="mt-0.5 block text-[11px] leading-snug text-white/60">{t(s.blurb)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** The division table. Your row stands out, and arrows show who moved since the last update. */
export function LeagueTable({ league, prev, tier, final = false }: { league: League; prev?: readonly Row[]; tier: number; final?: boolean }) {
  const before = new Map(prev?.map((r, i) => [r.team, i]))
  const n = league.table.length
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b1a12]/90">
      <table className="w-full table-fixed text-xs tabular-nums">
        <thead className="text-[10px] uppercase tracking-wide text-white/45">
          <tr>
            <th className="w-10 py-1.5 ps-2 text-start">#</th>
            <th className="text-start">{t('Club')}</th>
            <th className="w-7">{t('P')}</th>
            <th className="hidden w-6 min-[440px]:table-cell">{t('W')}</th>
            <th className="hidden w-6 min-[440px]:table-cell">{t('D')}</th>
            <th className="hidden w-6 min-[440px]:table-cell">{t('L')}</th>
            <th className="w-9">{t('GD')}</th>
            <th className="w-10 pe-2">{t('Pts')}</th>
          </tr>
        </thead>
        <tbody>
          {league.table.map((r, i) => {
            const you = r.team === 0
            const was = before.get(r.team)
            const moved = was === undefined ? 0 : was - i
            const zone = i < 2 && tier < 5 ? 'border-s-[#22c55e]' : i >= n - 2 && tier > 1 ? 'border-s-[#ef4444]' : 'border-s-transparent'
            return (
              <tr key={r.team} className={`border-s-2 ${zone} ${you ? 'bg-gold/15 font-bold text-white' : i % 2 ? 'bg-white/[0.03] text-white/80' : 'text-white/80'}`}>
                <td className="py-1.5 ps-2" dir="ltr">
                  {you ? <Jiggle value={i + 1} from={was !== undefined ? was + 1 : undefined} invert chip={false} /> : i + 1}
                  {moved !== 0 && <span className={`ms-0.5 text-[9px] ${moved > 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>{moved > 0 ? '▲' : '▼'}</span>}
                </td>
                <td className="truncate pe-1 text-start">
                  {final && i === 0 && '🏆 '}{league.teams[r.team].name}
                </td>
                <td className="text-center" dir="ltr">{r.p}</td>
                <td className="hidden text-center min-[440px]:table-cell" dir="ltr">{r.w}</td>
                <td className="hidden text-center min-[440px]:table-cell" dir="ltr">{r.d}</td>
                <td className="hidden text-center min-[440px]:table-cell" dir="ltr">{r.l}</td>
                <td className="text-center" dir="ltr">{r.gf - r.ga > 0 ? '+' : ''}{r.gf - r.ga}</td>
                <td className="pe-2 text-center font-extrabold" dir="ltr">{you ? <Jiggle value={r.pts} /> : r.pts}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="flex gap-3 px-2 py-1 text-[10px] text-white/45">
        {tier < 5 && <span><span className="text-[#22c55e]">▌</span>{t('Promotion race')}</span>}
        {tier > 1 && <span><span className="text-[#ef4444]">▌</span>{t('Relegation fight')}</span>}
      </p>
    </div>
  )
}

/** Your games in a stretch of matchdays, as score chips that pop in one after another. */
export function YourResults({ league, from, to }: { league: League; from: number; to: number }) {
  const games = league.results.slice(from, to).map((round) => {
    const m = round.find((x) => x.home === 0 || x.away === 0)!
    const home = m.home === 0
    const f = home ? m.hg : m.ag, a = home ? m.ag : m.hg
    const mine = m.events.filter((e) => e.kind === 'goal' && e.who === YOU && e.side === (home ? 0 : 1)).length
    return { opp: league.teams[home ? m.away : m.home].name, home, f, a, mine }
  })
  return (
    <ul className="grid gap-1.5">
      {games.map((g, n) => {
        const c = g.f > g.a ? '#22c55e' : g.f === g.a ? '#94a3b8' : '#ef4444'
        return (
          <li key={n} className="animate-pop flex items-center gap-2 rounded-xl bg-white/5 px-2 py-1.5 text-sm" style={{ animationDelay: `${n * 120}ms` }}>
            <span dir="ltr" className="w-12 shrink-0 rounded-md text-center font-extrabold tabular-nums text-[#05140b]" style={{ background: c }}>{g.f}–{g.a}</span>
            <span className="min-w-0 flex-1 truncate">{g.home ? t('vs {club}', { club: g.opp }) : t('at {club}', { club: g.opp })}</span>
            {g.mine > 0 && <span className="shrink-0 text-xs font-bold text-gold">⚽{g.mine > 1 ? `×${g.mine}` : ''} {t('You')}</span>}
          </li>
        )
      })}
    </ul>
  )
}

const ICON: Record<MatchEvent['kind'], string> = { goal: '⚽', chance: '💨', save: '🧤', post: '🥅', yellow: '🟨' }
function line(e: MatchEvent) {
  const name = e.who === YOU ? t('You') : e.who
  switch (e.kind) {
    case 'goal': return t('GOAL! {name} scores', { name })
    case 'chance': return t('{name} shoots wide', { name })
    case 'save': return t('Saved! {name} is denied', { name })
    case 'post': return t('{name} hits the post!', { name })
    default: return t('Yellow card for {name}', { name })
  }
}
/** Push apart any two players closer than a body width, so no dot ever sits on another. */
function apart<T extends { X: number; Y: number }>(teams: T[][]): T[][] {
  const all = teams.flat()
  for (let pass = 0; pass < 4; pass++)
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j]
        const dx = b.X - a.X, dy = b.Y - a.Y
        const d = Math.hypot(dx, dy) || 0.01
        if (d < 4) {
          const k = (4 - d) / 2 / d
          a.X -= dx * k; a.Y -= dy * k
          b.X += dx * k; b.Y += dy * k
        }
      }
  return teams
}
const wave = (n: number) => Math.sin(n * 12.9898) * 0.5 + 0.5

/** Where the ball is: near a goal when something happens there, otherwise moving about midfield. */
function ballAt(min: number, events: readonly MatchEvent[]): [number, number] {
  const e = [...events].reverse().find((x) => x.min <= min && min - x.min < 2.2 && x.kind !== 'yellow')
  if (e) {
    const right = e.side === 0
    const depth = e.kind === 'goal' ? 3.5 : e.kind === 'post' ? 4.5 : 12
    return [right ? 100 - depth : depth, e.kind === 'goal' ? 32 : 18 + wave(e.min) * 28]
  }
  return [50 + 30 * Math.sin(min * 0.9) + 9 * Math.sin(min * 2.3), 32 + 19 * Math.sin(min * 1.3 + 1)]
}

/**
 * The last matchday, live: a 2D pitch with both teams, the ball following the play, the score and a running commentary.
 * The clock runs 90 minutes in about 30 seconds (faster on demand), stops at half-time for the team talk, then plays
 * the second half with the mentality you picked. The result is the one the table counts.
 */
export function LiveMatch({ input, league, position, onDone }: { input: LeagueInput; league: League; position: string; onDone: (halftime: Style | undefined) => void }) {
  const [inp] = useState(input)
  const [ht, setHt] = useState<Style | undefined>(undefined)
  const [talked, setTalked] = useState(false)
  const [min, setMin] = useState(0)
  const [speed, setSpeed] = useState(1)
  const match = useMemo(() => keyMatch(inp, ht), [inp, ht])
  const stage = min < 45 ? 'first' : !talked ? 'talk' : min < 90 ? 'second' : 'full'
  const running = stage === 'first' || stage === 'second'

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setMin((m) => Math.min(m < 45 ? 45 : 90, m + 0.3 * speed)), 100)
    return () => clearInterval(id)
  }, [running, speed])

  const seen = match.events.filter((e) => e.min <= min)
  const hg = seen.filter((e) => e.kind === 'goal' && e.side === 0).length
  const ag = seen.filter((e) => e.kind === 'goal' && e.side === 1).length
  const lastGoal = seen.findLastIndex((e) => e.kind === 'goal')
  const goal = lastGoal >= 0 ? seen[lastGoal] : null
  useEffect(() => {
    if (goal?.who === YOU) navigator.vibrate?.([40, 40, 90])
  }, [lastGoal, goal?.who])

  const youSide = match.home === 0 ? 0 : 1
  const [bx, by] = ballAt(min, match.events)
  const team = (side: 0 | 1) => {
    const isYou = side === youSide
    const f = isYou ? formationOf(inp.tactic.formation) : formationOf('4-4-2')
    const me = isYou ? f.you[position] : -1
    // the block slides with the ball, pushes up when attacking, and the nearest players close it down
    const push = side === 0 ? bx - 50 : 50 - bx
    return f.spots.map(([x, y], i) => {
      const keeper = i === 0
      const along = keeper ? 3 + push * 0.05 : 6 + y * 0.5 + push * 0.55
      let X = side === 0 ? along : 100 - along
      let Y = 4 + x * 0.56 + (by - 32) * (keeper ? 0.12 : 0.22)
      if (!keeper) {
        X += Math.sin(min * 1.7 + i * 2.1 + side) * 1.6
        Y += Math.cos(min * 1.3 + i * 1.7 + side * 2) * 1.6
        const d = Math.hypot(bx - X, by - Y)
        if (d < 16) {
          const k = (1 - d / 16) * 0.6
          X += (bx - X) * k
          Y += (by - Y) * k
        }
      }
      return { X: Math.max(1.5, Math.min(98.5, X)), Y: Math.max(2, Math.min(62, Y)), me: i === me, keeper }
    })
  }
  const players = apart([team(0), team(1)])
  const f = youSide === 0 ? hg : ag, a = youSide === 0 ? ag : hg
  const mine = seen.filter((e) => e.kind === 'goal' && e.who === YOU && e.side === youSide).length
  const names = [league.teams[match.home].name, league.teams[match.away].name]

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0b1a12] px-3 py-2">
        <span className={`min-w-0 flex-1 truncate text-sm font-bold ${youSide === 0 ? 'text-gold' : ''}`}>{names[0]}</span>
        <span dir="ltr" className="display shrink-0 text-3xl tabular-nums">
          <Jiggle value={hg} chip={false} /> – <Jiggle value={ag} chip={false} />
        </span>
        <span className={`min-w-0 flex-1 truncate text-end text-sm font-bold ${youSide === 1 ? 'text-gold' : ''}`}>{names[1]}</span>
      </div>
      <p className="text-center text-xs font-bold uppercase tracking-widest text-white/60" dir="ltr">
        {stage === 'talk' ? t('Half-time') : stage === 'full' ? t('Full time') : `${Math.floor(min)}'`}
      </p>
      <div className="relative overflow-hidden rounded-2xl border border-white/15" style={{ background: GRASS }}>
        <svg viewBox="0 0 100 64" className="block w-full" role="img" aria-label={t('Live match')}>
          <g fill="none" stroke={LINE} strokeWidth={0.4}>
            {Array.from({ length: 10 }, (_, i) => <rect key={i} x={i * 10} y={0} width={10} height={64} fill={i % 2 ? 'rgba(255,255,255,0.035)' : 'none'} stroke="none" />)}
            <rect x={2} y={2} width={96} height={60} />
            <line x1={50} y1={2} x2={50} y2={62} />
            <circle cx={50} cy={32} r={7} />
            <rect x={2} y={18} width={14} height={28} />
            <rect x={84} y={18} width={14} height={28} />
            <rect x={0} y={28} width={2} height={8} stroke="#fff" />
            <rect x={98} y={28} width={2} height={8} stroke="#fff" />
          </g>
          {players.map((side, si) => side.map((p, i) => (
            <g key={`${si}-${i}`} className="ball-move" style={{ transform: `translate(${p.X}px, ${p.Y}px)` }}>
              <circle r={1.8} fill={p.me ? '#f5c84c' : p.keeper ? '#38bdf8' : si === youSide ? '#f8fafc' : '#ef4444'} stroke="#04140a" strokeWidth={0.4} />
            </g>
          )))}
          <g className="ball-move" style={{ transform: `translate(${bx}px, ${by}px)` }}>
            <circle r={1.1} fill="#fff" stroke="#111" strokeWidth={0.3} />
          </g>
        </svg>
        {goal && (
          <div key={lastGoal} className="goal-banner pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className={`display rounded-xl px-4 py-1 text-3xl ${goal.side === youSide ? 'bg-gold text-[#1b1400]' : 'bg-[#ef4444] text-white'}`}>
              {goal.who === YOU ? t('YOU SCORE!') : t('GOAL!')}
            </span>
          </div>
        )}
      </div>

      {stage === 'talk' && (
        <section className="animate-rise space-y-2 rounded-2xl border border-gold/40 bg-[#1a1608] p-3">
          <p className="eyebrow">{t('Half-time team talk')}</p>
          <p className="text-sm text-white/70">{f > a ? t('You lead. Protect it or go for more?') : f === a ? t('Level at the break. What now?') : t('You are behind. Time to gamble?')}</p>
          <div className="grid grid-cols-3 gap-1.5">
            {STYLES.map((s) => (
              <button key={s.id} className="rounded-xl border border-white/15 bg-white/5 p-2 text-sm font-bold" onClick={() => { setHt(s.id); setTalked(true) }}>
                {s.emoji} {t(s.label)}
              </button>
            ))}
          </div>
        </section>
      )}

      {running && (
        <div className="flex gap-1.5">
          {[1, 3].map((s) => (
            <button key={s} dir="ltr" className={`min-h-11 flex-1 rounded-xl border text-sm font-bold ${speed === s ? 'border-gold bg-gold/15' : 'border-white/15 bg-white/5'}`} onClick={() => setSpeed(s)}>
              ×{s}
            </button>
          ))}
          <button className="min-h-11 flex-[2] rounded-xl border border-white/15 bg-white/5 text-sm font-bold" onClick={() => setMin(min < 45 ? 45 : 90)}>
            {stage === 'first' ? t('Skip to half-time') : t('Skip to full time')}
          </button>
        </div>
      )}

      {stage === 'full' && (
        <section className="animate-rise space-y-2 rounded-2xl border border-white/15 bg-[#0b1a12] p-4 text-center">
          <p className="display text-2xl text-gold">{f > a ? t('Won it!') : f === a ? t('A draw') : t('Beaten')}</p>
          {mine > 0 && <p className="font-semibold">{t('You scored {n}', { n: mine })}</p>}
          <button className={buttonClass} onClick={() => onDone(ht)}>{t('See the final table')}</button>
        </section>
      )}

      <ul className="space-y-1" aria-live="polite">
        {seen.slice(-6).reverse().map((e) => (
          <li key={match.events.indexOf(e)} className={`animate-pop flex gap-2 rounded-lg px-2 py-1 text-sm ${e.who === YOU ? 'bg-gold/15 font-semibold' : e.kind === 'goal' ? 'bg-white/10 font-semibold' : 'text-white/70'}`}>
            <span dir="ltr" className="w-7 shrink-0 tabular-nums text-white/50">{e.min}'</span>
            <span>{ICON[e.kind]}</span>
            <span className="min-w-0 flex-1">{line(e)} <span className="text-white/40">· {names[e.side]}</span></span>
          </li>
        ))}
      </ul>
    </div>
  )
}

