import { ltr, t } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { playerOptions } from '../lib/options'
import { createRng, hashSeed } from '../lib/rng'
import { scoreChoice } from '../lib/scoring'
import { ChoiceList, Reveal, RoundHeader, RoundShell, matchContext, matchResult } from './shared'
import type { RoundProps } from './types'

export default function WhoScored({ matches, allMatches, onComplete }: RoundProps) {
  const match = matches[0]
  const { options, correct } = useMemo(
    () => playerOptions(match, allMatches, createRng(hashSeed('who-scored' + match.id))),
    [match, allMatches],
  )
  const [picked, setPicked] = useState<string | null>(null)
  const score = picked === null ? 0 : scoreChoice(picked === correct)

  return (
    <RoundShell>
      <RoundHeader title={t('Who scored?')}>
        {matchResult(match)}
        <p className="text-sm font-normal text-white/60">{matchContext(match)}</p>
        <p className="text-sm font-normal">{t('Which of these players scored in this match?')}</p>
      </RoundHeader>
      <ChoiceList
        options={options.map((o) => ({ value: o, label: o }))}
        correct={correct}
        picked={picked}
        onPick={setPicked}
      />
      {picked !== null && (
        <Reveal
          score={score}
          matches={[match]}
          onContinue={() => onComplete({ score, answer: picked })}
        >
          <p className="text-sm text-white/70">
            {t('Scorers: {list}', { list: ltr(match.scorers.map((s) => `${s.player} ${s.minute}'`).join(', ')) })}
          </p>
        </Reveal>
      )}
    </RoundShell>
  )
}
