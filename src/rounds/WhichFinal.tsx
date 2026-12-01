import { t } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { plausibleMatches } from '../lib/options'
import { createRng, hashSeed, shuffle } from '../lib/rng'
import { scoreChoice } from '../lib/scoring'
import { ChoiceList, Reveal, RoundHeader, RoundPhoto, matchContext, matchTitle } from './shared'
import type { RoundProps } from './types'

export default function WhichFinal({ matches, image, allMatches, onComplete }: RoundProps) {
  const match = matches[0]
  const options = useMemo(() => {
    const rng = createRng(hashSeed('which-final' + match.id))
    return shuffle([match, ...plausibleMatches(match, allMatches, 3, rng)], rng)
  }, [match, allMatches])
  const [picked, setPicked] = useState<string | null>(null)
  const score = picked === null ? 0 : scoreChoice(picked === match.id)

  return (
    <div>
      <RoundHeader title={t('Which match is this?')}>{t('Which match does this photo show?')}</RoundHeader>
      <RoundPhoto image={image} />
      <ChoiceList
        options={options.map((m) => ({ value: m.id, label: `${matchTitle(m)} · ${matchContext(m)}` }))}
        correct={match.id}
        picked={picked}
        onPick={setPicked}
      />
      {picked !== null && (
        <Reveal
          score={score}
          matches={[match]}
          image={image}
          onContinue={() => onComplete({ score, answer: picked })}
        />
      )}
    </div>
  )
}
