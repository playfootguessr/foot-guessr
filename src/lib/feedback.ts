/**
 * Optional sound and haptics, off until the player turns them on (saved as `feedback` in the progress
 * object). Tones are synthesised with WebAudio, so there are no audio files and no network.
 */
let enabled = false
export const setFeedbackEnabled = (on: boolean) => {
  enabled = on
}

let ctx: AudioContext | null = null

function beep(freq: number, start: number, length: number, type: OscillatorType = 'sine') {
  if (!ctx) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.value = freq
  const t0 = ctx.currentTime + start
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + length + 0.02)
}

/** Notes (Hz and delay) played for a score: rising for good, a single note for middling, low for a miss. */
export function toneFor(score: number): { freq: number; at: number }[] {
  if (score >= 700) return [{ freq: 523, at: 0 }, { freq: 784, at: 0.1 }]
  if (score > 0) return [{ freq: 440, at: 0 }]
  return [{ freq: 196, at: 0 }, { freq: 147, at: 0.12 }]
}

type Note = { freq: number; at: number; length?: number }

/** Plays notes through the shared audio context. Nothing happens unless the player switched sound on. */
function play(notes: Note[], type: OscillatorType = 'sine', haptic = 0): void {
  if (!enabled) return
  if (haptic) {
    try {
      navigator.vibrate?.(haptic)
    } catch {
      // vibration unsupported
    }
  }
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    ctx ??= new Ctor()
    void ctx.resume()
    for (const n of notes) beep(n.freq, n.at, n.length ?? 0.16, type)
  } catch {
    // audio unavailable
  }
}

/** Called when an answer is locked in. Does nothing unless the player switched it on. */
export function lockInFeedback(score: number): void {
  play(toneFor(score), score === 0 ? 'triangle' : 'sine', 15)
}

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** A soft tick for each of the last seconds of a timed round (skipped when the player asked for reduced motion). */
export function tickFeedback(secondsLeft: number): void {
  if (reducedMotion()) return
  play([{ freq: secondsLeft <= 2 ? 880 : 660, at: 0, length: 0.05 }], 'square')
}

/** Notes of the fanfare for a perfect round or a new badge: a quick rising arpeggio. */
export const FANFARE: Note[] = [{ freq: 523, at: 0 }, { freq: 659, at: 0.1 }, { freq: 784, at: 0.2 }, { freq: 1047, at: 0.3, length: 0.3 }]
export const celebrateFeedback = (): void => play(FANFARE, 'sine', 30)

/** Notes of the streak chime on the results screen. */
export const CHIME: Note[] = [{ freq: 784, at: 0, length: 0.25 }, { freq: 988, at: 0.14, length: 0.3 }]
export const streakFeedback = (): void => play(CHIME)
