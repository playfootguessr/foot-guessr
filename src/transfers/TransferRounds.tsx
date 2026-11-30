import { asset } from '../lib/asset'
import { useMemo, useState } from 'react'
import { type Difficulty, faceCrop, feeTolerance, showPortraitHint } from '../lib/difficulty'
import { getPlayerImage, getTransfer } from '../lib/data'
import { feeFromSlider, formatFee, scoreFee, sliderFromFee, SLIDER_MAX, transferLine } from '../lib/transfers'
import { ChoiceList, PhotoCredit, Reveal, RoundHeader, buttonClass } from '../rounds/shared'
import type { RoundResult, Transfer, TransferQuestion } from '../types'

type Props = { question: TransferQuestion; difficulty: Difficulty; onComplete: (r: RoundResult) => void }

/** Portrait of the player (when we have one). Shown before the answer only where it does not give it away. */
function Portrait({ t }: { t: Transfer }) {
  const img = getPlayerImage(t.player)
  if (!img) return null
  return (
    <figure className="card mb-4 animate-rise overflow-hidden p-0">
      <img src={asset(img.file)} alt={t.player} className="h-56 w-full object-cover object-top" />
    </figure>
  )
}

function TransferFacts({ t }: { t: Transfer }) {
  const img = getPlayerImage(t.player)
  return (
    <div className="space-y-2 text-sm text-white/70">
      <p className="font-semibold text-white">
        {t.player} · {transferLine(t)}
      </p>
      {t.feeNote && <p>{t.feeNote}</p>}
      <p className="mt-1 italic text-white/85">💡 {t.fact}</p>
      {img && <PhotoCredit image={img} />}
    </div>
  )
}

/** "How much did X cost?" Quadratic slider, scored by ratio. */
export function TransferFee({ question, difficulty, onComplete }: Props) {
  const t = getTransfer(question.transferId)
  const [pos, setPos] = useState(sliderFromFee(60))
  const [score, setScore] = useState<number | null>(null)
  const guess = feeFromSlider(pos)

  return (
    <div>
      <RoundHeader title="Transfer fee">
        <p>
          {t.player} moved from {t.from} to {t.to} in {t.year}.
        </p>
        <p className="mt-2 text-base font-normal">How much did the move cost? Reported fee, in euros.</p>
      </RoundHeader>
      {showPortraitHint(difficulty) && <Portrait t={t} />}
      <div className="card mb-5 px-4 py-6">
        <p className="glow-number mb-4 text-center text-6xl font-extrabold">{formatFee(guess)}</p>
        <input
          type="range"
          className="w-full"
          min={0}
          max={SLIDER_MAX}
          value={pos}
          disabled={score !== null}
          aria-label="Your guess"
          onChange={(e) => setPos(Number(e.target.value))}
        />
        <div className="mt-2 flex justify-between text-xs text-white/40">
          <span>€0</span>
          <span>€250m</span>
        </div>
      </div>
      {score === null ? (
        <button className={buttonClass} onClick={() => setScore(scoreFee(guess, t.fee!, feeTolerance(difficulty)))}>
          Lock in
        </button>
      ) : (
        <Reveal score={score} matches={[]} onContinue={() => onComplete({ score, answer: guess })}>
          <p className="text-sm text-white/70">
            Answer: {formatFee(t.fee)} · you said {formatFee(guess)}
          </p>
          <TransferFacts t={t} />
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
  const t = getTransfer(question.transferId)
  const [picked, setPicked] = useState<string | null>(null)
  const score = picked === null ? null : picked === correct ? 1000 : 0
  return (
    <div>
      <RoundHeader title={title}>{prompt}</RoundHeader>
      {portrait && showPortraitHint(difficulty) && <Portrait t={t} />}
      <ChoiceList options={options} correct={correct} picked={picked} onPick={setPicked} />
      {score !== null && (
        <Reveal score={score} matches={[]} onContinue={() => onComplete({ score, answer: picked })}>
          <TransferFacts t={t} />
        </Reveal>
      )}
    </div>
  )
}

/** "Where did X sign?" */
export function TransferClub({ question, difficulty, onComplete }: Props) {
  const t = getTransfer(question.transferId)
  const options = (question.options ?? []).map((c) => ({ value: c, label: c }))
  return (
    <Choice
      question={question}
      difficulty={difficulty}
      onComplete={onComplete}
      portrait
      title="Which club?"
      prompt={
        <p>
          {t.player} left {t.from} in {t.year}. Which club did they sign for?
        </p>
      }
      options={options}
      correct={t.to}
    />
  )
}

/** "Who moved from A to B for €X?" */
export function TransferPlayer({ question, difficulty, onComplete }: Props) {
  const t = getTransfer(question.transferId)
  const options = useMemo(
    () => (question.options ?? []).map((id) => ({ value: id, label: getTransfer(id).player })),
    [question.options],
  )
  return (
    <Choice
      question={question}
      difficulty={difficulty}
      onComplete={onComplete}
      title="Who was it?"
      prompt={
        <>
          <p>
            A {positionName(t.position)} moved from {t.from} to {t.to} in {t.year}.
          </p>
          <p className="mt-1 text-base font-normal text-white/70">
            {t.fee === null ? 'It was a free transfer.' : `Reported fee: ${formatFee(t.fee)}.`}
          </p>
        </>
      }
      options={options}
      correct={t.id}
    />
  )
}

/** Who is this?: only the top of the head and face, cropped tighter and greyer as difficulty rises. */
export function TransferFace({ question, difficulty, onComplete }: Props) {
  const t = getTransfer(question.transferId)
  const img = getPlayerImage(t.player)!
  const { zoom, grey } = faceCrop(difficulty)
  const options = useMemo(
    () => (question.options ?? []).map((id) => ({ value: id, label: getTransfer(id).player })),
    [question.options],
  )
  const [picked, setPicked] = useState<string | null>(null)
  const score = picked === null ? null : picked === t.id ? 1000 : 0
  return (
    <div>
      <RoundHeader title="Who is this?">Name the player from the face.</RoundHeader>
      <figure className="card mb-4 aspect-square animate-rise overflow-hidden p-0">
        <img
          src={asset(img.file)}
          alt="Footballer to identify"
          className="h-full w-full object-cover"
          style={{
            objectPosition: '50% 12%',
            transform: `scale(${zoom})`,
            transformOrigin: '50% 18%',
            filter: grey ? 'grayscale(1) contrast(1.1)' : undefined,
          }}
        />
      </figure>
      <ChoiceList options={options} correct={t.id} picked={picked} onPick={setPicked} />
      {score !== null && (
        <Reveal score={score} matches={[]} onContinue={() => onComplete({ score, answer: picked })}>
          <TransferFacts t={t} />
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