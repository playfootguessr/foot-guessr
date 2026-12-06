import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BALLS, DRILLS, KICKS, SWEET, type DodgeResult, type Drill, type DrillResult, type ShotResult, type Skill } from '../lib/pitch'
import { t } from '../lib/i18n'
import { buttonClass, ghostClass } from '../rounds/shared'
import { createPitch, type PitchEvent, type PitchHandle } from './engine'
import Stick from './Stick'

const SHOT_TEXT: Record<ShotResult, string> = { goal: 'GOAL!', saved: 'Saved!', post: 'Off the post!', bar: 'Off the bar!', wide: 'Wide', over: 'Over the bar', wall: 'Blocked by the wall' }
const DODGE_TEXT: Record<DodgeResult, string> = { close: 'Close call!', jumped: 'Over it!', dodged: 'Dodged!', hit: 'Hit!' }
const good = (r: string) => r === 'goal' || r === 'close' || r === 'jumped' || r === 'dodged'

/**
 * The playable 3D drill, full screen: the scene from engine.ts plus the controls drawn over it.
 * `onDone` gets the result; `onExit` (training only) leaves without one.
 */
export default function PitchGame({ drill, skill, seed, title, onDone, onExit }: { drill: Drill; skill: Skill; seed: string; title?: string; onDone: (r: DrillResult) => void; onExit?: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const game = useRef<PitchHandle | null>(null)
  const [marks, setMarks] = useState<string[]>([])
  const [flash, setFlash] = useState<{ text: string; ok: boolean; key: number } | null>(null)
  const [count, setCount] = useState<number | null>(drill === 'dribble' ? 3 : null)
  const [aiming, setAiming] = useState(drill !== 'dribble')
  const [done, setDone] = useState<DrillResult | null>(null)
  const [curl, setCurl] = useState(0)
  const [failed, setFailed] = useState(false)
  const swipe = useRef<{ x: number; y: number; lastX: number } | null>(null)
  const [hurt, setHurt] = useState(0)
  const [streak, setStreak] = useState(0)
  // Stick and Jump button on touch screens, keyboard hint on computers; switches by itself when the player uses the other one
  const [keys, setKeys] = useState(() => !window.matchMedia?.('(pointer: coarse)').matches)
  useEffect(() => {
    const down = (e: KeyboardEvent) => ['ArrowLeft', 'ArrowRight', 'ArrowUp', ' '].includes(e.key) && setKeys(true)
    const touch = (e: PointerEvent) => e.pointerType !== 'mouse' && setKeys(false)
    window.addEventListener('keydown', down)
    window.addEventListener('pointerdown', touch)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('pointerdown', touch)
    }
  }, [])
  const info = DRILLS.find((d) => d.id === drill)!

  useEffect(() => {
    const el = host.current
    if (!el) return
    let gone = false
    let handle: PitchHandle | null = null
    const onEvent = (e: PitchEvent) => {
      if (e.type === 'aim') setAiming(true)
      else if (e.type === 'shot') {
        setMarks((m) => [...m, e.outcome.result])
        setFlash({ text: SHOT_TEXT[e.outcome.result], ok: e.outcome.result === 'goal', key: Math.random() })
        navigator.vibrate?.(e.outcome.result === 'goal' ? [40, 40, 80] : 30)
      } else if (e.type === 'count') setCount(e.n > 0 ? e.n : null)
      else if (e.type === 'dodge') {
        setMarks((m) => [...m, e.result])
        setStreak((n) => (e.result === 'hit' ? 0 : n + 1))
        if (e.result === 'hit') setHurt(Math.random())
        setFlash({ text: DODGE_TEXT[e.result], ok: e.result !== 'hit', key: Math.random() })
        navigator.vibrate?.(e.result === 'hit' ? [80, 30, 40] : e.result === 'close' ? 25 : 12)
      } else if (e.type === 'done') setDone(e.result)
    }
    createPitch(el, {
      drill, skill, seed, onEvent,
      onPower: (p) => {
        if (bar.current) bar.current.style.width = `${Math.round(p * 100)}%`
      },
    })
      .then((h) => {
        if (gone) h.dispose()
        else game.current = handle = h
      })
      .catch(() => setFailed(true))
    return () => {
      gone = true
      handle?.dispose()
      game.current = null
    }
    // the skill object may be rebuilt on every render: restart only when its values change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drill, seed, skill.steady, skill.keeper, skill.press])

  useEffect(() => {
    if (!flash) return
    const id = setTimeout(() => setFlash(null), 1300)
    return () => clearTimeout(id)
  }, [flash])

  const total = drill === 'dribble' ? BALLS : KICKS
  const shoot = () => {
    setAiming(false)
    game.current?.shoot()
  }
  // a portal: a transformed parent (the page's entry animation) would otherwise trap a fixed overlay inside it
  return createPortal(
    <div className="fixed inset-0 z-50 select-none bg-[#050a1f] text-white" role="dialog" aria-modal="true" aria-label={t(info.label)}>
      <div
        ref={host}
        className="absolute inset-0"
        onPointerDown={(e) => (swipe.current = { x: e.clientX, y: e.clientY, lastX: e.clientX })}
        onPointerMove={(e) => {
          // drag sideways: the player follows your finger
          const s = swipe.current
          if (!s || drill !== 'dribble') return
          const w = host.current?.clientWidth || 360
          game.current?.nudge(((e.clientX - s.lastX) / w) * 6.5)
          s.lastX = e.clientX
        }}
        onPointerUp={(e) => {
          const s = swipe.current
          swipe.current = null
          if (!s || drill !== 'dribble') return
          const dx = e.clientX - s.x, dy = e.clientY - s.y
          if (dy < -35 && Math.abs(dy) > Math.abs(dx)) game.current?.jump()
        }}
      />
      {/* top bar: what you are playing and how it is going */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent p-3 pb-8">
        <div className="min-w-0">
          <p className="eyebrow">{info.emoji} {t(info.label)}</p>
          {title && <p className="truncate text-sm font-bold">{title}</p>}
          <p className="mt-1 flex gap-1" aria-label={t('{n} of {total}', { n: marks.filter(good).length, total })}>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={`h-2.5 w-5 rounded-full ${i >= marks.length ? 'bg-white/20' : good(marks[i]) ? 'bg-[#22c55e]' : 'bg-coral'}`} />
            ))}
          </p>
        </div>
        {onExit && (
          <button className="pointer-events-auto min-h-11 rounded-xl bg-white/10 px-3 text-sm font-semibold" onClick={onExit}>
            {t('Leave')}
          </button>
        )}
      </div>

      {count !== null && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/30 text-center">
          <p key={count} className="animate-pop display text-8xl text-gold">{count}</p>
          <p className="max-w-xs px-4 text-sm font-semibold">
            {keys
              ? t('Press the left and right arrow keys to get out of the red rings. Press the up arrow or Space to hop over a low shot. An orange ring is a curler still following you.')
              : t('Push the stick to get out of the red rings: the further you push, the faster you run. Flick it up or press Jump to hop over a low shot. An orange ring is a curler still following you.')}
          </p>
        </div>
      )}
      {hurt !== 0 && <div key={hurt} className="pointer-events-none absolute inset-0 animate-hurt shadow-[inset_0_0_90px_30px_rgba(239,68,68,.75)]" />}
      {drill === 'dribble' && streak >= 3 && !done && (
        <p dir="ltr" className="pointer-events-none absolute end-3 top-16 display text-2xl text-gold drop-shadow">×{streak}</p>
      )}
      {flash && (
        <div className="pointer-events-none absolute inset-x-0 top-1/3 text-center">
          <p key={flash.key} className={`animate-pop display text-5xl drop-shadow-[0_4px_10px_rgba(0,0,0,.6)] ${flash.ok ? 'text-gold' : 'text-white'}`}>{t(flash.text)}</p>
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <p>{t('3D is not available on this device.')}</p>
          {onExit && <button className={buttonClass} onClick={onExit}>{t('Back')}</button>}
        </div>
      )}

      {/* controls */}
      {!done && drill !== 'dribble' && (
        <div className="absolute inset-x-0 bottom-0 space-y-2 bg-gradient-to-t from-black/80 to-transparent p-3 pt-10 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          <p className="text-center text-xs font-semibold text-white/80">{t('Drag on the goal to aim. Shoot when the bar is in the green.')}</p>
          <div className="relative h-3 overflow-hidden rounded-full bg-white/15" dir="ltr" aria-hidden="true">
            <div className="absolute inset-y-0 bg-[#22c55e]/45" style={{ left: `${SWEET[0] * 100}%`, width: `${(SWEET[1] - SWEET[0]) * 100}%` }} />
            <div ref={bar} className="absolute inset-y-0 left-0 rounded-full bg-gold" style={{ width: '0%' }} />
          </div>
          {drill === 'freekick' && (
            <label className="flex items-center gap-2 text-xs font-semibold" dir="ltr">
              <span>↶</span>
              <input
                type="range" min={-1} max={1} step={0.05} value={curl} aria-label={t('Curl')} className="flex-1 accent-[#f5c84c]"
                onChange={(e) => {
                  const v = Number(e.target.value)
                  setCurl(v)
                  game.current?.setCurl(v)
                }}
              />
              <span>↷</span>
            </label>
          )}
          <button className={buttonClass} disabled={!aiming} onClick={shoot}>{t('Shoot')}</button>
        </div>
      )}
      {!done && drill === 'dribble' && count === null && keys && (
        <div dir="ltr" className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center gap-3 p-4 text-xs font-bold text-white/80">
          <span className="rounded-lg border border-white/25 bg-black/40 px-3 py-2">← → {t('Move')}</span>
          <span className="rounded-lg border border-white/25 bg-black/40 px-3 py-2">↑ / Space {t('Jump')}</span>
        </div>
      )}
      {!done && drill === 'dribble' && count === null && !keys && (
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Stick onMove={(x) => game.current?.steer(x)} onFlickUp={() => game.current?.jump()} />
          <button
            className="h-20 w-20 touch-none rounded-full bg-gold text-base font-extrabold text-[#1b1400] shadow-[0_6px_16px_rgba(0,0,0,.5),inset_0_-5px_10px_rgba(0,0,0,.2)] active:scale-95"
            onPointerDown={() => game.current?.jump()}
          >
            {t('Jump')}
          </button>
        </div>
      )}

      {done && (
        <div className="absolute inset-x-0 bottom-0 animate-rise space-y-3 bg-gradient-to-t from-black/90 via-black/75 to-transparent p-4 pt-16 text-center pb-[max(1rem,env(safe-area-inset-bottom))]">
          <p className="eyebrow">{t(info.label)}</p>
          <p dir="ltr" className="display text-5xl text-gold">{done.made}/{done.of}</p>
          <p className="text-sm text-white/70">{t('Score: {n}/100', { n: done.score })}</p>
          <button className={buttonClass} onClick={() => onDone(done)}>{t('Continue')}</button>
          {onExit && <button className={ghostClass} onClick={onExit}>{t('Leave')}</button>}
        </div>
      )}
    </div>,
    document.body,
  )
}
