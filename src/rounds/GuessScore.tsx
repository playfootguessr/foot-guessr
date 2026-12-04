import { ltr, t } from '../lib/i18n'
import { useState } from 'react'
import { scoreGuessScore } from '../lib/scoring'
import { ActionBar, Reveal, RoundHeader, RoundShell, buttonClass, matchContext } from './shared'
import type { RoundProps } from './types'

function Stepper({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  disabled: boolean
}) {
  const round = 'h-11 w-14 rounded-full bg-white/10 text-2xl font-bold transition active:scale-90 disabled:opacity-30'
  return (
    <div className="card flex-1 px-2 py-2 text-center">
      <p className="mb-1 truncate text-sm font-semibold text-white/70">{label}</p>
      <p key={value} className="animate-pop glow-number text-4xl font-extrabold">
        {value}
      </p>
      <div className="mt-1 flex justify-center gap-3">
        <button aria-label={t('Decrease {team}', { team: label })} className={round} disabled={disabled} onClick={() => onChange(Math.max(0, value - 1))}>
          −
        </button>
        <button aria-label={t('Increase {team}', { team: label })} className={round} disabled={disabled} onClick={() => onChange(Math.min(20, value + 1))}>
          +
        </button>
      </div>
    </div>
  )
}

export default function GuessScore({ matches, onComplete }: RoundProps) {
  const match = matches[0]
  const [home, setHome] = useState(1)
  const [away, setAway] = useState(1)
  const [score, setScore] = useState<number | null>(null)

  return (
    <RoundShell>
      <RoundHeader title={t('Guess the score')}>
        {ltr(`${match.home} v ${match.away}`)}
        <p className="text-sm font-normal text-white/70">
          {matchContext(match)} · {match.venue}
        </p>
        <p className="mt-1 text-xs font-normal text-white/70">
          {t('Score at the end of play, including extra time but not penalties.')}
        </p>
      </RoundHeader>
      <div dir="ltr" className="flex gap-3">
        <Stepper label={match.home} value={home} onChange={setHome} disabled={score !== null} />
        <Stepper label={match.away} value={away} onChange={setAway} disabled={score !== null} />
      </div>
      {score === null ? (
        <ActionBar>
          <button className={buttonClass} onClick={() => setScore(scoreGuessScore({ home, away }, match.score))}>
            {t('Lock in')}
          </button>
        </ActionBar>
      ) : (
        <Reveal score={score} matches={[match]} onContinue={() => onComplete({ score, answer: { home, away } })}>
          <p className="text-sm text-white/70">
            {t('You guessed {guess}.', { guess: ltr(`${home}-${away}`) })}
          </p>
        </Reveal>
      )}
    </RoundShell>
  )
}
