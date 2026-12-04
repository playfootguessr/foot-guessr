import { t } from './lib/i18n'
import { useRef, useState } from 'react'
import { ProgressBar } from './Game'
import { track } from './lib/analytics'
import { getPlayerImage, getTransfer, transfers } from './lib/data'
import { squareFor } from './lib/share'
import { createRng } from './lib/rng'
import { DIFFICULTIES, type Difficulty, transfersFor } from './lib/difficulty'
import { LEAGUES, focusTransfers } from './lib/leagues'
import { pickTransferSession } from './lib/transfers'
import { buttonClass, ghostClass } from './rounds/shared'
import { limitMs, MAX_ROUND_POINTS } from './lib/timing'
import { TimedRound } from './timer'
import { transferRounds } from './transfers/TransferRounds'
import type { RoundResult, TransferQuestion } from './types'
import { CountUp, DifficultyPicker, Toggle, scoreColor } from './ui'
import { asset } from './lib/asset'

/** Transfers mode: 5 random rounds about fees, destinations and players. Not saved anywhere. */
export default function Transfers({ onExit, difficulty, onDifficulty }: { onExit: () => void; difficulty: Difficulty; onDifficulty: (d: Difficulty) => void }) {
  const rng = useRef(createRng(Date.now()))
  const [recent, setRecent] = useState(false)
  const [leagues, setLeagues] = useState<string[]>([])
  const [questions, setQuestions] = useState<TransferQuestion[] | null>(null)
  const [scores, setScores] = useState<number[]>([])
  const [bonuses, setBonuses] = useState<number[]>([])
  const [copied, setCopied] = useState(false)

  const pool = transfersFor(focusTransfers(transfers, { recent, leagues }), difficulty)
  const players = new Set(pool.map((t) => t.player)).size
  const canStart = players >= 8
  const level = t(DIFFICULTIES.find((d) => d.id === difficulty)!.label)
  const start = () => {
    setQuestions(pickTransferSession(rng.current, pool, 5, (p) => !!getPlayerImage(p)))
    setScores([])
    setBonuses([])
    setCopied(false)
  }
  const toggleLeague = (l: string) => setLeagues(leagues.includes(l) ? leagues.filter((x) => x !== l) : [...leagues, l])

  if (!questions) {
    return (
      <div className="fill animate-rise gap-5">
        <DifficultyPicker value={difficulty} onChange={onDifficulty} />
        <section>
          <h2 className="eyebrow mb-3">{t('Focus')}</h2>
          <div className="flex flex-wrap gap-2">
            <Toggle label={t('Recent (2025–26)')} on={recent} onChange={() => setRecent(!recent)} />
            {LEAGUES.map((l) => (
              <Toggle key={l} label={l} on={leagues.includes(l)} onChange={() => toggleLeague(l)} />
            ))}
          </div>
          <p className="mt-2 text-xs text-white/65">
            {t('A move counts for a league if either club plays there. None selected = everything.')}{' '}
            {canStart ? t('{count} transfers match.', { count: pool.length }) : t('Too few transfers match these filters. Loosen them.')}
          </p>
        </section>
        <div className="action-bar flex gap-2">
          <button className={`${buttonClass} !w-auto flex-[2]`} disabled={!canStart} onClick={start}>
            {t('Start Transfers')}
          </button>
          <button className={`${ghostClass} !w-auto flex-1`} onClick={onExit}>
            {t('Back')}
          </button>
        </div>
      </div>
    )
  }
  const index = scores.length
  const total = scores.reduce((s, n) => s + n, 0) + bonuses.reduce((s, n) => s + n, 0)
  const max = questions.length * MAX_ROUND_POINTS

  if (index >= questions.length) {
    const text = `${t('Football Guessr Transfers ({difficulty})', { difficulty: level })} · ${total.toLocaleString('en-US')}/${max.toLocaleString('en-US')} ${scores.map(squareFor).join('')}\n${window.location.origin + window.location.pathname}`
    const share = async () => {
      track('transfers-shared')
      try {
        await navigator.clipboard.writeText(text)
        setCopied(true)
      } catch {
        window.prompt(t('Copy your result:'), text)
      }
    }
    return (
      <div className="animate-rise space-y-4">
        <section className="card space-y-3 p-5 text-center">
          <h2 className="eyebrow">{t('Transfers · {difficulty} · final', { difficulty: level })}</h2>
          <p className="glow-number text-6xl font-extrabold" style={{ color: scoreColor((total / max) * 1000) }}>
            <CountUp to={total} ms={900} />
          </p>
          <p className="text-sm text-white/60">{t('out of {max}', { max: max.toLocaleString('en-US') })}</p>
          <p className="text-3xl tracking-widest">{scores.map(squareFor).join('')}</p>
        </section>
        <ul className="space-y-2">
          {questions.map((q, i) => {
            const move = getTransfer(q.transferId)
            return (
              <li key={q.transferId} className="card flex items-center justify-between px-4 py-3 text-sm">
                <span dir="ltr">
                  {move.player} <span className="text-white/50">· {move.to} {move.year}</span>
                </span>
                <span className="font-bold" style={{ color: scoreColor(scores[i]) }}>
                  {scores[i]}
                  {bonuses[i] > 0 && <span className="ms-1 text-xs text-gold">⚡+{bonuses[i]}</span>}
                </span>
              </li>
            )
          })}
        </ul>
        <button className={buttonClass} onClick={share}>
          {copied ? t('Copied!') : t('Share result')}
        </button>
        <button className={ghostClass} onClick={start}>
          {t('Play again')}
        </button>
        <button className={ghostClass} onClick={() => setQuestions(null)}>
          {t('Change focus')}
        </button>
        <button className={ghostClass} onClick={onExit}>
          {t('Home')}
        </button>
      </div>
    )
  }

  const q = questions[index]
  const Round = transferRounds[q.type]
  return (
    <div className="fill gap-2">
      <ProgressBar
        total={questions.length}
        scores={scores}
        totalPoints={total}
        label={t('Round {n} of {total}', { n: index + 1, total: questions.length })}
      />
      <TimedRound
        key={`${q.transferId}-${index}`}
        limitMs={limitMs(q.type)}
        waitFor={q.type === 'transfer-face' ? [asset(getPlayerImage(getTransfer(q.transferId).player)?.file ?? '')].filter(Boolean) : []}
        onComplete={(r: RoundResult) => {
          setScores((s) => [...s, r.score])
          setBonuses((b) => [...b, r.bonus ?? 0])
          if (index + 1 === questions.length) track('transfers-finished')
        }}
      >
        {(done) => <Round difficulty={difficulty} question={q} onComplete={done} />}
      </TimedRound>
    </div>
  )
}