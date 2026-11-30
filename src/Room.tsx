import { useMemo, useState } from 'react'
import Game from './Game'
import { track } from './lib/analytics'
import { pickDaily } from './lib/daily'
import { images, matches } from './lib/data'
import { newRoomCode, parseRoomCode, ROOM_CODE_LENGTH, roomSeed } from './lib/rooms'
import { squareFor } from './lib/share'
import { MAX_ROUND_POINTS, roundPoints } from './lib/timing'
import { buttonClass, ghostClass } from './rounds/shared'
import type { RoundResult } from './types'
import { CountUp } from './ui'

type Stage = 'choose' | 'lobby' | 'playing' | 'done'

/** Play with friends: same code, same questions, each on their own phone. Not saved, not part of the daily. */
export default function Room({ onExit }: { onExit: () => void }) {
  const [stage, setStage] = useState<Stage>('choose')
  const [code, setCode] = useState('')
  const [typed, setTyped] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [results, setResults] = useState<RoundResult[]>([])
  const questions = useMemo(() => (code ? pickDaily(roomSeed(code), { matches, images }) : []), [code])

  const enter = (next: string, event: 'room-created' | 'room-joined') => {
    track(event)
    setCode(next)
    setStage('lobby')
  }

  if (stage === 'playing')
    return (
      <>
        <p className="mb-3 text-sm font-bold text-gold">Room {code}</p>
        <Game
          questions={questions}
          onFinish={(r) => {
            setResults(r)
            setStage('done')
            track('room-finished')
          }}
        />
      </>
    )

  if (stage === 'done') {
    const total = results.reduce((s, r) => s + roundPoints(r), 0)
    return (
      <div className="space-y-4">
        <div className="card animate-rise p-5 text-center">
          <p className="eyebrow">Room {code}</p>
          <p className="glow-number mt-1 text-6xl font-extrabold">
            <CountUp to={total} ms={1200} />
          </p>
          <p className="text-white/50">out of {(results.length * MAX_ROUND_POINTS).toLocaleString('en-US')}</p>
          <p className="mt-3 text-3xl" aria-label="Round results">
            {results.map((r) => squareFor(r.score)).join(' ')}
          </p>
          <p className="mt-3 text-sm font-semibold">Compare scores with your friends: highest wins.</p>
        </div>
        <button className={buttonClass} onClick={() => enter(newRoomCode(), 'room-created')}>
          New room
        </button>
        <button className={ghostClass} onClick={onExit}>
          Home
        </button>
      </div>
    )
  }

  if (stage === 'lobby')
    return (
      <div className="space-y-4">
        <div className="card animate-rise p-6 text-center">
          <p className="eyebrow">Room code</p>
          <p className="glow-number mt-2 select-all text-5xl font-extrabold tracking-[0.2em]">{code}</p>
          <p className="mt-4 text-sm text-white/70">
            Friends open the game, tap <b>Play with friends</b> and type this code. Everyone gets the same 5 questions on
            their own phone. Start together, then compare scores.
          </p>
        </div>
        <button className={buttonClass} onClick={() => setStage('playing')}>
          Start
        </button>
        <button className={ghostClass} onClick={() => setStage('choose')}>
          Back
        </button>
      </div>
    )

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Play with friends</h1>
      <div className="card animate-rise space-y-3 p-5">
        <p className="text-sm text-white/70">Start a room and tell your friends the code.</p>
        <button className={buttonClass} onClick={() => enter(newRoomCode(), 'room-created')}>
          Create a room
        </button>
      </div>
      <form
        className="card animate-rise space-y-3 p-5"
        onSubmit={(e) => {
          e.preventDefault()
          const next = parseRoomCode(typed)
          if (next) enter(next, 'room-joined')
          else setInvalid(true)
        }}
      >
        <label htmlFor="room-code" className="block text-sm text-white/70">
          Got a code from a friend?
        </label>
        <input
          id="room-code"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value)
            setInvalid(false)
          }}
          maxLength={ROOM_CODE_LENGTH + 2}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="CODE"
          aria-invalid={invalid}
          className="w-full rounded-full border border-white/15 bg-black/30 px-4 py-3 text-center text-2xl font-bold uppercase tracking-[0.3em] placeholder:text-white/25 focus:border-coral focus:outline-none"
        />
        {invalid && (
          <p role="alert" className="text-sm font-semibold text-gold">
            A room code has {ROOM_CODE_LENGTH} letters and numbers. Check it with your friend.
          </p>
        )}
        <button type="submit" className={ghostClass}>
          Join room
        </button>
      </form>
      <button className={ghostClass} onClick={onExit}>
        Home
      </button>
    </div>
  )
}
