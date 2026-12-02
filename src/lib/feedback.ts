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

/** Called when an answer is locked in. Does nothing unless the player switched it on. */
export function lockInFeedback(score: number): void {
  if (!enabled) return
  try {
    navigator.vibrate?.(15)
  } catch {
    // vibration unsupported
  }
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    ctx ??= new Ctor()
    void ctx.resume()
    for (const n of toneFor(score)) beep(n.freq, n.at, 0.16, score === 0 ? 'triangle' : 'sine')
  } catch {
    // audio unavailable
  }
}
