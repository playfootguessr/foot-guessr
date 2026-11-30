import { describe, expect, it } from 'vitest'
import { challengeMessage, challengeText, challengeUrl, inviteText, parseChallenge } from './challenge'
import { shareText } from './share'

const c = { dayNo: 24, total: 3870 }

describe('challenge link', () => {
  it('survives a round trip through the URL', () => {
    const url = challengeUrl('https://x.test/game/', c)
    expect(parseChallenge(new URL(url).hash)).toEqual(c)
    expect(challengeText(c, 'https://x.test/')).toContain('3,870/5,500')
  })
  it('ignores malformed or impossible values', () => {
    for (const h of ['', '#challenge=', '#challenge=24', '#challenge=0.100', '#challenge=24.9999', '#challenge=24.-1', '#challenge=a.b', '#other=1.2'])
      expect(parseChallenge(h)).toBeNull()
  })
  it('compares scores only on the same day', () => {
    expect(challengeMessage(c, 24, null)).toContain('Can you beat it')
    expect(challengeMessage(c, 24, 4000)).toContain('by 130')
    expect(challengeMessage(c, 24, 3000)).toContain('ahead by 870')
    expect(challengeMessage(c, 24, 3870)).toContain('Level')
    expect(challengeMessage(c, 25, 5000)).toContain('puzzle #24')
  })
})

describe('home screen invitation', () => {
  it('is a plain invitation before playing', () => {
    const text = inviteText('https://x.test/', 24, null)
    expect(text).toContain('https://x.test/')
    expect(text).not.toContain('#challenge')
  })
  it('carries the score to beat after playing', () => {
    expect(inviteText('https://x.test/', 24, 3870)).toContain('#challenge=24.3870')
  })
})

describe('streak in the share text', () => {
  it('appears from the second day', () => {
    expect(shareText(2, 100, [100], 'u', 1100, 1)).not.toContain('🔥')
    expect(shareText(2, 100, [100], 'u', 1100, 7)).toContain('🔥 7-day streak')
  })
})
