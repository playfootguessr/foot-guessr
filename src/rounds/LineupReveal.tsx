import { t } from '../lib/i18n'
import { useEffect, useMemo, useState } from 'react'
import { plausibleMatches } from '../lib/options'
import { createRng, hashSeed, shuffle } from '../lib/rng'
import { scoreLineupReveal } from '../lib/scoring'
import { ChoiceList, Reveal, RoundHeader, RoundShell, matchContext, matchTitle } from './shared'
import type { RoundProps } from './types'

const REVEAL_EVERY_MS = 2500

export default function LineupReveal({ matches, allMatches, onComplete }: RoundProps) {
  const match = matches[0]
  const { names, options } = useMemo(() => {
    const rng = createRng(hashSeed('lineup-reveal' + match.id))
    const side = rng() < 0.5 ? match.lineups.home : match.lineups.away
    const choices = shuffle([match, ...plausibleMatches(match, allMatches, 3, rng)], rng)
    return { names: side, options: choices }
  }, [match, allMatches])

  const [revealed, setRevealed] = useState(1)
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState<number | null>(null)

  useEffect(() => {
    if (picked !== null || revealed >= names.length) return
    const t = setTimeout(() => setRevealed((r) => r + 1), REVEAL_EVERY_MS)
    return () => clearTimeout(t)
  }, [revealed, picked, names.length])

  const pick = (id: string) => {
    setPicked(id)
    setScore(scoreLineupReveal(id === match.id, revealed))
  }

  return (
    <RoundShell>
      <RoundHeader title={t('Lineup reveal')}>
        <p className="text-sm font-normal">{t('Which match is this starting XI from?')}</p>
        <p className="text-xs font-normal text-white/70">{t('Fewer names revealed = more points (−80 each).')}</p>
      </RoundHeader>
      <ol className="grid grid-cols-3 gap-1 text-xs">
        {names.map((n, i) =>
          i < revealed ? (
            <li key={n + i} className="data-text card animate-pop truncate px-2 py-0.5 font-medium">
              <span className="me-1.5 text-xs font-bold text-grass-bright">{i + 1}</span>
              {n}
            </li>
          ) : (
            <li key={n + i} className="rounded-[1.25rem] border border-dashed border-white/10 px-2 py-0.5 text-white/30">
              <span className="me-1.5 text-xs">{i + 1}</span>???
            </li>
          ),
        )}
      </ol>
      <ChoiceList
        options={options.map((m) => ({ value: m.id, label: `${matchTitle(m)} · ${matchContext(m)}` }))}
        correct={match.id}
        picked={picked}
        onPick={pick}
      />
      {score !== null && (
        <Reveal
          score={score}
          matches={[match]}
          onContinue={() => onComplete({ score, answer: { picked, revealed } })}
        >
          <p className="text-sm text-white/70">{t('Names revealed when you answered: {count}', { count: revealed })}</p>
        </Reveal>
      )}
    </RoundShell>
  )
}
