import { asset } from './lib/asset'
import { useEffect, useState } from 'react'
import { getPlayerImage } from './lib/data'
import { isPassed, lessons, nextLesson } from './lib/learn'
import { ChoiceList, PhotoCredit, buttonClass, ghostClass } from './rounds/shared'
import type { Lesson } from './types'

function LessonList({ learned, onOpen, onExit }: { learned: string[]; onOpen: (id: string) => void; onExit: () => void }) {
  const done = lessons.filter((l) => learned.includes(l.id)).length
  const next = nextLesson(learned)
  return (
    <div className="animate-rise space-y-4">
      <header>
        <h2 className="eyebrow">Learn football</h2>
        <p className="mt-1 text-lg font-semibold leading-snug">
          No football knowledge needed. Read a short lesson, answer a few questions, move on.
        </p>
        <p className="mt-2 text-sm text-white/60">
          {done} of {lessons.length} lessons done
        </p>
        <div className="score-track mt-2">
          <div className="score-fill" style={{ width: `${(done / lessons.length) * 100}%`, background: 'var(--color-gold, #fbbf24)' }} />
        </div>
      </header>
      {next && (
        <button className={buttonClass} onClick={() => onOpen(next.id)}>
          {done === 0 ? 'Start with: ' : 'Continue: '}
          {next.title}
        </button>
      )}
      <ul className="space-y-2.5">
        {lessons.map((l, i) => (
          <li key={l.id} className="animate-rise" style={{ animationDelay: `${i * 40}ms` }}>
            <button onClick={() => onOpen(l.id)} className="choice flex items-center gap-3 text-left">
              <span className="text-2xl">{l.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{l.title}</span>
                <span className="block text-xs font-normal text-white/60">{l.summary}</span>
              </span>
              {learned.includes(l.id) && <span className="text-lg text-green-400" aria-label="Done">✓</span>}
            </button>
          </li>
        ))}
      </ul>
      {done === lessons.length && (
        <p className="card p-4 text-sm text-white/80">
          You have finished every lesson. Time to try Practice on Easy, or Transfers, and see how much you remember.
        </p>
      )}
      <button className={ghostClass} onClick={onExit}>
        Back
      </button>
    </div>
  )
}

function LessonView({
  lesson,
  onFinish,
  onBack,
  onOpen,
  learned,
}: {
  lesson: Lesson
  learned: string[]
  onFinish: (passed: boolean) => void
  onBack: () => void
  onOpen: (id: string) => void
}) {
  const steps = lesson.cards.length + lesson.quiz.length
  const [step, setStep] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [correct, setCorrect] = useState(0)
  const inCards = step < lesson.cards.length
  const finished = step >= steps
  const passed = isPassed(correct, lesson.quiz.length)

  useEffect(() => {
    if (finished && passed) onFinish(true)
  }, [finished, passed, onFinish])

  if (finished) {
    const upcoming = nextLesson(passed ? [...learned, lesson.id] : learned, lesson.id)
    return (
      <div className="animate-rise space-y-4">
        <section className="card space-y-2 p-5 text-center">
          <h2 className="eyebrow">{lesson.title}</h2>
          <p className="glow-number text-5xl font-extrabold">
            {correct}/{lesson.quiz.length}
          </p>
          <p className="text-white/70">
            {passed ? 'Lesson learned. Nice work!' : 'Almost. Read it once more and try again, it only takes a minute.'}
          </p>
        </section>
        {upcoming && passed && (
          <button className={buttonClass} onClick={() => onOpen(upcoming.id)}>
            Next: {upcoming.title}
          </button>
        )}
        {!passed && (
          <button className={buttonClass} onClick={() => onOpen(lesson.id)}>
            Try again
          </button>
        )}
        <button className={ghostClass} onClick={onBack}>
          All lessons
        </button>
      </div>
    )
  }

  const bar = (
    <div className="mb-5 flex gap-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={steps} aria-valuenow={step}>
      {Array.from({ length: steps }, (_, i) => (
        <span key={i} className="round-dot" style={i <= step ? { background: i < lesson.cards.length ? 'var(--color-coral, #db5049)' : '#fbbf24' } : undefined} />
      ))}
    </div>
  )

  if (inCards) {
    const card = lesson.cards[step]
    const img = card.player ? getPlayerImage(card.player) : undefined
    return (
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-white/50">
          {lesson.emoji} {lesson.title} · {step + 1} of {lesson.cards.length}
        </p>
        {bar}
        <article key={step} className="card animate-rise space-y-3 p-5">
          {img && <img src={asset(img.file)} alt={card.player} className="h-52 w-full rounded-2xl object-cover object-top" />}
          <h3 className="text-2xl font-extrabold leading-tight">{card.heading}</h3>
          <p className="text-base leading-relaxed text-white/85">{card.text}</p>
          {img && <PhotoCredit image={img} />}
        </article>
        <div className="mt-4 space-y-3">
          <button className={buttonClass} onClick={() => setStep(step + 1)}>
            {step === lesson.cards.length - 1 ? 'Quick check' : 'Next'}
          </button>
          {step > 0 && (
            <button className={ghostClass} onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}
        </div>
      </div>
    )
  }

  const qi = step - lesson.cards.length
  const q = lesson.quiz[qi]
  const options = q.options.map((o, i) => ({ value: String(i), label: o }))
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-white/50">
        {lesson.emoji} {lesson.title} · question {qi + 1} of {lesson.quiz.length}
      </p>
      {bar}
      <h3 className="mb-4 animate-rise text-xl font-bold leading-snug">{q.q}</h3>
      <ChoiceList
        key={qi}
        options={options}
        correct={String(q.answer)}
        picked={picked === null ? null : String(picked)}
        onPick={(v) => {
          setPicked(Number(v))
          if (Number(v) === q.answer) setCorrect(correct + 1)
        }}
      />
      {picked !== null && (
        <section className="card mt-4 animate-rise space-y-3 p-4">
          <p className={`font-bold ${picked === q.answer ? 'text-green-400' : 'text-coral-bright'}`}>
            {picked === q.answer ? 'Correct!' : 'Not quite.'}
          </p>
          <p className="text-sm text-white/80">{q.explain}</p>
          <button
            className={buttonClass}
            onClick={() => {
              setPicked(null)
              setStep(step + 1)
            }}
          >
            {qi === lesson.quiz.length - 1 ? 'See result' : 'Next question'}
          </button>
        </section>
      )}
    </div>
  )
}

/** Learn mode: short lessons and quick checks for people new to football. */
export default function Learn({
  learned,
  onLearned,
  onExit,
}: {
  learned: string[]
  onLearned: (id: string) => void
  onExit: () => void
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0) // a new attempt restarts the lesson from its first card
  const open = (id: string) => {
    setAttempt(attempt + 1)
    setOpenId(id)
  }
  const lesson = lessons.find((l) => l.id === openId)
  if (!lesson) return <LessonList learned={learned} onOpen={open} onExit={onExit} />
  return (
    <LessonView
      key={`${lesson.id}-${attempt}`}
      lesson={lesson}
      learned={learned}
      onFinish={() => !learned.includes(lesson.id) && onLearned(lesson.id)}
      onBack={() => setOpenId(null)}
      onOpen={open}
    />
  )
}