import { t } from '../lib/i18n'
import { asset } from '../lib/asset'
import { useEffect, useMemo, useRef, useState } from 'react'
import { type Difficulty, faceCrop, feeTolerance, scoreFace, showPortraitHint } from '../lib/difficulty'
import { getPlayerImage, getTransfer } from '../lib/data'
import { feeFromSlider, formatFee, scoreFee, sliderFromFee, SLIDER_MAX, transferLine } from '../lib/transfers'
import { ActionBar, ChoiceList, Reveal, RoundHeader, RoundShell, buttonClass } from '../rounds/shared'
import type { RoundResult, Transfer, TransferQuestion } from '../types'

type Props = { question: TransferQuestion; difficulty: Difficulty; onComplete: (r: RoundResult) => void }

/** Portrait of the player (when we have one). Shown before the answer only where it does not give it away. */
function Portrait({ move }: { move: Transfer }) {
  const img = getPlayerImage(move.player)
  if (!img) return null
  return (
    <figure className="card round-photo">
      <img src={asset(img.file)} alt={move.player} className="object-top" />
    </figure>
  )
}

/** "How much did X cost?" Quadratic slider, scored by ratio. */
export function TransferFee({ question, difficulty, onComplete }: Props) {
  const move = getTransfer(question.transferId)
  const [pos, setPos] = useState(sliderFromFee(60))
  const [score, setScore] = useState<number | null>(null)
  const guess = feeFromSlider(pos)

  return (
    <RoundShell>
      <RoundHeader title={t('Transfer fee')}>
        <p>{t('{player} moved from {from} to {to} in {year}.', { player: move.player, from: move.from, to: move.to, year: move.year })}</p>
        <p className="mt-1 text-sm font-normal">{t('How much did the move cost? Reported fee, in euros.')}</p>
      </RoundHeader>
      {showPortraitHint(difficulty) && <Portrait move={move} />}
      <div className="card px-4 py-1.5">
        <p className="glow-number text-center text-4xl font-extrabold">{formatFee(guess)}</p>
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
        <div className="mt-2 flex justify-between text-xs text-white/65">
          <span>€0</span>
          <span>€250m</span>
        </div>
      </div>
      {score === null ? (
        <ActionBar>
          <button className={buttonClass} onClick={() => setScore(scoreFee(guess, move.fee!, feeTolerance(difficulty)))}>
            {t('Lock in')}
          </button>
        </ActionBar>
      ) : (
        <Reveal score={score} matches={[]} team={move.to} image={getPlayerImage(move.player)} headline={t('Answer: {answer} · you said {guess}', { answer: formatFee(move.fee), guess: formatFee(guess) })} onContinue={() => onComplete({ score, answer: guess })}>
        </Reveal>
      )}
    </RoundShell>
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
    <RoundShell>
      <RoundHeader title={title}>{prompt}</RoundHeader>
      {portrait && showPortraitHint(difficulty) && <Portrait move={move} />}
      <ChoiceList options={options} correct={correct} picked={picked} onPick={setPicked} />
      {score !== null && (
        <Reveal score={score} matches={[]} team={move.to} image={getPlayerImage(move.player)} headline={`${move.player} · ${transferLine(move)}`} onContinue={() => onComplete({ score, answer: picked })}>
        </Reveal>
      )}
    </RoundShell>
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
          <p className="mt-0.5 text-sm font-normal text-white/70">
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
  const imgRef = useRef<HTMLImageElement>(null)

  // The photo zooms out smoothly (no cuts): the scale glides from the first to the last zoom over the whole
  // reveal, evenly in log-scale so it feels steady. Only the score steps, once per `stepMs`.
  useEffect(() => {
    if (picked !== null) return
    const total = zooms.length * stepMs
    const from = Math.log(zooms[0])
    const to = Math.log(zooms[zooms.length - 1])
    const start = performance.now()
    let raf = 0
    const frame = (now: number) => {
      const k = Math.min(1, (now - start) / total)
      if (imgRef.current) imgRef.current.style.transform = `scale(${Math.exp(from + (to - from) * k)})`
      if (k < 1) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [picked, zooms, stepMs])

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
    <RoundShell>
      <RoundHeader title={t('Who is this?')}>
        {t('Name the player from the face.')}
        <p className="text-xs font-normal text-white/70">{t('The photo zooms out slowly. The longer you wait, the fewer points.')}</p>
      </RoundHeader>
      <figure className="card round-photo">
        <img
          src={asset(img.file)}
          ref={imgRef}
          alt={done ? move.player : t('Footballer to identify')}
          style={{
            objectPosition: '50% 12%',
            ...(done ? { transform: 'scale(1)' } : {}),
            transformOrigin: '50% 24%',
            transition: done ? 'transform 0.9s ease-out, filter 0.9s ease-out' : 'none',
            willChange: done ? undefined : 'transform',
            filter: grey && !done ? 'grayscale(1) contrast(1.1)' : undefined,
          }}
        />
      </figure>
      <p className="text-center text-xs text-white/70" dir="ltr">
        {t('Worth {points} points now (−{penalty} every {seconds}s)', { points: scoreFace(true, stage, difficulty), penalty, seconds: stepMs / 1000 })}
      </p>
      <ChoiceList options={options} correct={move.id} picked={picked} onPick={pick} />
      {score !== null && (
        <Reveal score={score} matches={[]} team={move.to} image={getPlayerImage(move.player)} headline={`${move.player} · ${transferLine(move)}`} onContinue={() => onComplete({ score, answer: { picked, stage } })}>
        </Reveal>
      )}
    </RoundShell>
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