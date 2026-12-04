import { ltr, t } from '../lib/i18n'
import { useState } from 'react'
import { scoreOrder } from '../lib/scoring'
import { ActionBar, Reveal, RoundHeader, RoundShell, buttonClass, matchTitle } from './shared'
import type { RoundProps } from './types'

export default function OrderThese({ matches, onComplete }: RoundProps) {
  // `matches` arrives in the shuffled order chosen by the picker.
  const [order, setOrder] = useState(() => matches.map((m) => m.id))
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [score, setScore] = useState<number | null>(null)
  const byId = new Map(matches.map((m) => [m.id, m]))
  const locked = score !== null

  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length || from === to) return
    const next = [...order]
    next.splice(to, 0, next.splice(from, 1)[0])
    setOrder(next)
  }

  const correctOrder = [...matches].sort((a, b) => a.date.localeCompare(b.date))
  const arrow = 'h-11 w-11 rounded-full bg-white/10 text-lg transition active:scale-90 disabled:opacity-25'

  return (
    <RoundShell>
      <RoundHeader title={t('Put in order')}>{t('Oldest at the top, most recent at the bottom. Use the arrows to move a match.')}</RoundHeader>
      <ol className="space-y-1.5">
        {order.map((id, i) => {
          const m = byId.get(id)!
          const right = locked && correctOrder[i].id === id
          const tone = locked
            ? right
              ? 'border-pitch bg-pitch/25 animate-pop'
              : 'border-coral bg-coral/25 animate-shake'
            : 'cursor-grab border-white/10 bg-white/[0.07]'
          return (
            <li
              key={id}
              draggable={!locked}
              onDragStart={() => setDragIndex(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) move(dragIndex, i)
                setDragIndex(null)
              }}
              className={`flex items-center gap-3 rounded-2xl border px-3 py-1 transition-colors ${tone}`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-grass text-sm font-bold text-ink">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{matchTitle(m)}</p>
                <p className="truncate text-xs text-white/70">
                  {ltr(`${m.competition} ${m.stage}`)}
                  {locked && ` · ${ltr(m.date)}`}
                </p>
              </div>
              {!locked && (
                <div className="flex gap-1.5">
                  <button aria-label={t('Move up')} className={arrow} disabled={i === 0} onClick={() => move(i, i - 1)}>
                    ↑
                  </button>
                  <button
                    aria-label={t('Move down')}
                    className={arrow}
                    disabled={i === order.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    ↓
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ol>
      {score === null ? (
        <ActionBar>
          <button className={buttonClass} onClick={() => setScore(scoreOrder(order, matches))}>
            {t('Lock in')}
          </button>
        </ActionBar>
      ) : (
        <Reveal score={score} matches={correctOrder} headline={t('Correct order: {list}', { list: ltr(correctOrder.map((m) => String(m.year)).join(' → ')) })} onContinue={() => onComplete({ score, answer: order })}>
          <p className="text-sm text-white/70">
            {t('Correct order: {list}', { list: ltr(correctOrder.map((m) => `${m.competition} ${m.stage}, ${m.year}`).join(' → ')) })}
          </p>
        </Reveal>
      )}
    </RoundShell>
  )
}
