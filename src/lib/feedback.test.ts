import { describe, expect, it } from 'vitest'
import { CHIME, FANFARE, celebrateFeedback, lockInFeedback, setFeedbackEnabled, streakFeedback, tickFeedback, toneFor } from './feedback'

describe('sound cues', () => {
  it('lock-in tones rise for a good score and fall for a miss', () => {
    expect(toneFor(1000)[1].freq).toBeGreaterThan(toneFor(1000)[0].freq)
    expect(toneFor(0)[1].freq).toBeLessThan(toneFor(0)[0].freq)
  })
  it('the fanfare rises note by note and the chime has two notes', () => {
    for (let i = 1; i < FANFARE.length; i++) expect(FANFARE[i].freq).toBeGreaterThan(FANFARE[i - 1].freq)
    expect(CHIME).toHaveLength(2)
  })
  it('every cue is silent and safe when sound is off or audio is missing', () => {
    setFeedbackEnabled(false)
    expect(() => { lockInFeedback(1000); tickFeedback(3); celebrateFeedback(); streakFeedback() }).not.toThrow()
    setFeedbackEnabled(true) // node has no AudioContext: still must not throw
    expect(() => { lockInFeedback(0); tickFeedback(1); celebrateFeedback(); streakFeedback() }).not.toThrow()
    setFeedbackEnabled(false)
  })
})
