import { t } from '../lib/i18n'
import { asset } from '../lib/asset'
import { useEffect, useMemo, useState } from 'react'
import { type Difficulty, faceCrop, feeTolerance, scoreFace, showPortraitHint } from '../lib/difficulty'
import { getPlayerImage, getTransfer } from '../lib/data'
import { feeFromSlider, formatFee, scoreFee, sliderFromFee, SLIDER_MAX, transferLine } from '../lib/transfers'
import { ChoiceList, PhotoCredit, Reveal, RoundHeader, buttonClass } from '../rounds/shared'
import type { RoundResult, Transfer, TransferQuestion } from '../types'

type Props = { question: TransferQuestion; difficulty: Difficulty; onComplete: (r: RoundResult) => void }

/** Portrait of the player (when we have one). Shown before the answer only where it does not give it away. */
function Portrait({ move }: { move: Transfer }) {
  const img = getPlayerImage(move.player)
  if (!img) return null
  return (
    <figure className="card mb-4 animate-rise overflow-hidden p-0">
      <img src={asset(img.file)} alt={move.player} className="h-56 w-full object-cover object-top" />
    </figure>
  )
}

function TransferFacts({ move }: { move: Transfer }) {
  const img = getPlayerImage(move.player)
  return (
    <div className="space-y-2 text-sm text-white/70">
      <p className="data-text font-semibold text-white">
        {move.player} · {transferLine(move)}
      </p>
      {move.feeNote && <p className="data-text">{move.feeNote}</p>}
      <p className="data-text mt-1 italic text-white/85">💡 {move.fact}</p>
      {img && <PhotoCredit image={img} />}
    </div>
  )
}

/** "How much did X cost?" Quadratic slider, scored by ratio. */
export function TransferFee({ question, difficulty, onComplete }: Props) {
  const move = getTransfer(question.transferId)
  const [pos, setPos] = useState(sliderFromFee(60))
  const [score, setScore] = useState<number | null>(null)
  const guess = feeFromSlider(pos)

  return (
    <div>
      <RoundHeader title={t('Transfer fee')}>
        <p>{t('{player} moved from {from} to {to} in {year}.', { player: move.player, from: move.from, to: move.to, year: move.year })}</p>
        <p className="mt-2 text-base font-normal">{t('How much did the move cost? Reported fee, in euros.')}</p>
      </RoundHeader>
      {showPortraitHint(difficulty) && <Portrait move={move} />}
      <div className="card mb-5 px-4 py-6">
        <p className="glow-number mb-4 text-center text-6xl font-extrabold">{formatFee(guess)}</p>
        <input
          type="range"
          className="w-full"
          min={0}
          max={SLIDER_MAX}
          value={pos}
          disabled={score !== null}
          aria-label={t('Your guess')}
          onChange={(e) => setPos(Number(e.target.value))}
        />
        <div className="mt-2 flex justify-between text-xs text-white/40">
          <span>€0</span>
          <span>€250m</span>
        </div>
      </div>
      {score === null ? (
        <button className={buttonClass} onClick={() => setScore(scoreFee(guess, move.fee!, feeTolerance(difficulty)))}>
          {t('Lock in')}
        </button>
      ) : (
        <Reveal score={score} matches={[]} headline={t('Answer: {answer} · you said {guess}', { answer: formatFee(move.fee), guess: formatFee(guess) })} onContinue={() => onComplete({ score, answer: guess })}>
          <p className="text-sm text-white/70">
            {t('Answer: {answer} · you said {guess}', { answer: formatFee(move.fee), guess: formatFee(guess) })}
          </p>
          <TransferFacts move={move} />
        </Reveal>
      )}
    </div>
  )
}

function Choice({
  question,
  title,
  prompt,
  options,
  correct,
  portrait,
  difficulty,
  onComplete,
}: Props & { portrait?: boolean; title: string; prompt: React.ReactNode; options: { value: string; label: string }[]; correct: string }) {
  const move = getTransfer(question.transferId)
  const [picked, setPicked] = useState<string | null>(null)
  const score = picked === null ? null : picked === correct ? 1000 : 0
  return (
    <div>
      <RoundHeader title={title}>{prompt}</RoundHeader>
      {portrait && showPortraitHint(difficulty) && <Portrait move={move} />}
      <ChoiceList options={options} correct={correct} picked={picked} onPick={setPicked} />
      {score !== null && (
        <Reveal score={score} matches={[]} headline={`${move.player} · ${transferLine(move)}`} onContinue={() => onComplete({ score, answer: picked })}>
          <TransferFacts move={move} />
        </Reveal>
      )}
    </div>
  )
}

/** "Where did X sign?" */
export function TransferClub({ question, difficulty, onComplete }: Props) {
  const move = getTransfer(question.transferId)
  const options = (question.options ?? []).map((c) => ({ value: c, label: c }))
  return (
    <Choice
      question={question}
      difficulty={difficulty}
      onComplete={onComplete}
      portrait
      title={t('Which club?')}
      prompt={
        <p>{t('{player} left {from} in {year}. Which club did they sign for?', { player: move.player, from: move.from, year: move.year })}</p>
      }
      options={options}
      correct={move.to}
    />
  )
}

/** "Who moved from A to B for €X?" */
export function TransferPlayer({ question, difficulty, onComplete }: Props) {
  const move = getTransfer(question.transferId)
  const options = useMemo(
    () => (question.options ?? []).map((id) => ({ value: id, label: getTransfer(id).player })),
    [question.options],
  )
  return (
    <Choice
      question={question}
      difficulty={difficulty}
      onComplete={onComplete}
      title={t('Who was it?')}
      prompt={
        <>
          <p>{t('A {position} moved from {from} to {to} in {year}.', { position: t(positionName(move.position)), from: move.from, to: move.to, year: move.year })}</p>
          <p className="mt-1 text-base font-normal text-white/70">
            {move.fee === null ? t('It was a free transfer.') : t('Reported fee: {fee}.', { fee: formatFee(move.fee) })}
          </p>
        </>
      }
      options={options}
      correct={move.id}
    />
  )
}

/**
 * Who is this?: starts as a very tight crop of part of the face and widens every few seconds.
 * Each stage shown costs points (like lineup-reveal), so early recognition is worth the most.
 */
export function TransferFace({ question, difficulty, onComplete }: Props) {
  const move = getTransfer(question.transferId)
  const img = getPlayerImage(move.player)!
  const { zooms, stepMs, penalty, grey } = faceCrop(difficulty)
  const options = useMemo(
    () => (question.options ?? []).map((id) => ({ value: id, label: getTransfer(id).player })),
    [question.options],
  )
  const [stage, setStage] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [score, setScore] = useState<number | null>(null)

  useEffect(() => {
    if (picked !== null || stage >= zooms.length - 1) return
    const id = setTimeout(() => setStage((s) => s + 1), stepMs)
    return () => clearTimeout(id)
  }, [stage, picked, zooms.length, stepMs])

  const pick = (id: string) => {
    setPicked(id)
    setScore(scoreFace(id === move.id, stage, difficulty))
  }
  // After the answer the whole photo is shown.
  const done = picked !== null
  return (
    <div>
      <RoundHeader title={t('Who is this?')}>
        {t('Name the player from the face.')}
        <p className="text-sm font-normal text-white/60">{t('The photo widens every few seconds. Each step costs points.')}</p>
      </RoundHeader>
      <figure className="card mb-4 aspect-square animate-rise overflow-hidden p-0">
        <img
          src={asset(img.file)}
          alt={done ? move.player : t('Footballer to identify')}
          className="h-full w-full object-cover"
          style={{
            objectPosition: '50% 12%',
            transform: `scale(${done ? 1 : zooms[stage]})`,
            transformOrigin: '50% 24%',
            transition: 'transform 0.9s ease-out, filter 0.9s ease-out',
            filter: grey && !done ? 'grayscale(1) contrast(1.1)' : undefined,
          }}
        />
      </figure>
      <p className="mb-3 text-center text-xs text-white/50" dir="ltr">
        {t('Step {n} of {total} (−{penalty} per step)', { n: stage + 1, total: zooms.length, penalty })}
      </p>
      <ChoiceList options={options} correct={move.id} picked={picked} onPick={pick} />
      {score !== null && (
        <Reveal score={score} matches={[]} headline={`${move.player} · ${transferLine(move)}`} onContinue={() => onComplete({ score, answer: { picked, stage } })}>
          <TransferFacts move={move} />
        </Reveal>
      )}
    </div>
  )
}

const positionName = (p: Transfer['position']) =>
  ({ GK: 'goalkeeper', DF: 'defender', MF: 'midfielder', FW: 'forward' })[p]

export const transferRounds = {
  'transfer-fee': TransferFee,
  'transfer-club': TransferClub,
  'transfer-player': TransferPlayer,
  'transfer-face': TransferFace,
} as const