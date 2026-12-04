import { t } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { numberTarget } from '../lib/numberTarget'
import { createRng, hashSeed } from '../lib/rng'
import { scoreNumber } from '../lib/scoring'
import { ActionBar, Reveal, RoundHeader, RoundShell, buttonClass, matchContext, matchResult } from './shared'
import type { RoundProps } from './types'

export default function GuessNumber({ matches, onComplete }: RoundProps) {
  const match = matches[0]
  const target = useMemo(
    () => numberTarget(match, createRng(hashSeed('guess-number' + match.id)))!,
    [match],
  )
  const [guess, setGuess] = useState(Math.round((target.min + target.max) / 2 / target.step) * target.step)
  const [score, setScore] = useState<number | null>(null)
  const fmt = (n: number) => n.toLocaleString('en-GB')
  const unit = target.kind === 'minute' ? "'" : ''

  return (
    <RoundShell>
      <RoundHeader title={t('Guess the number')}>
        {matchResult(match)}
        <p className="text-sm font-normal text-white/70">{matchContext(match)}</p>
        <p className="mt-1 text-sm font-normal">{t(target.prompt)}</p>
      </RoundHeader>
      <div className="card px-4 py-4">
        <p className="glow-number mb-3 text-center text-5xl font-extrabold">
          {fmt(guess)}
          {unit}
        </p>
        <input
          type="range"
          className="w-full"
          min={target.min}
          max={target.max}
          step={target.step}
          value={guess}
          disabled={score !== null}
          aria-label={t('Your guess')}
          onChange={(e) => setGuess(Number(e.target.value))}
        />
        <div className="mt-2 flex justify-between text-xs text-white/65">
          <span>{fmt(target.min)}</span>
          <span>{fmt(target.max)}</span>
        </div>
      </div>
      <p className="text-center text-xs text-white/70">{t('Exact is worth 1000. Every 1% off costs about 29 points; 35% off or more scores 0.')}</p>
      {score === null ? (
        <ActionBar>
          <button className={buttonClass} onClick={() => setScore(scoreNumber(guess, target.value))}>
            {t('Lock in')}
          </button>
        </ActionBar>
      ) : (
        <Reveal score={score} matches={[match]} onContinue={() => onComplete({ score, answer: guess })}>
          <p className="text-sm text-white/70">
            {t('Answer: {answer} · you said {guess}', { answer: fmt(target.value) + unit, guess: fmt(guess) + unit })}
          </p>
        </Reveal>
      )}
    </RoundShell>
  )
}
