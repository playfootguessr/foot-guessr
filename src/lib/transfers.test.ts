import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import transfersJson from '../data/transfers.json'
import type { Transfer } from '../types'
import { getPlayerImage, playerImages } from './data'
import { createRng } from './rng'
import { leagueOf as leagueOfClub, LEAGUES, focusTransfers, transferLeagues } from './leagues'
import { DIFFICULTIES, faceCrop, feeTolerance, scoreFace, matchesFor, transfersFor } from './difficulty'
import { matches } from './data'
import { limitMs } from './timing'
import { clubOptions, playerOptions, CLUB_POOL, feeFromSlider, pickTransferSession, scoreFee, sliderFromFee } from './transfers'

const transfers = transfersJson as Transfer[]
const hasPhoto = (p: string) => !!getPlayerImage(p)

describe('scoreFee', () => {
  it('is perfect on the exact fee', () => expect(scoreFee(100, 100)).toBe(1000))
  it('is zero at double or half', () => {
    expect(scoreFee(2 * 105 - 5, 100)).toBe(0)
    expect(scoreFee(0, 100)).toBeLessThan(100)
  })
  it('treats small fees fairly', () => expect(scoreFee(12, 10)).toBeGreaterThan(700))
  it('decreases as the guess moves away', () => expect(scoreFee(110, 100)).toBeGreaterThan(scoreFee(150, 100)))
})

describe('fee slider', () => {
  it('covers 0 to 250', () => {
    expect(feeFromSlider(0)).toBe(0)
    expect(feeFromSlider(1000)).toBe(250)
  })
  it('round-trips', () => {
    for (const fee of [0, 10, 45, 100, 222]) expect(Math.abs(feeFromSlider(sliderFromFee(fee)) - fee)).toBeLessThanOrEqual(1)
  })
})

describe('transfers.json', () => {
  it('has unique ids and sane values', () => {
    expect(new Set(transfers.map((t) => t.id)).size).toBe(transfers.length)
    for (const t of transfers) {
      expect(t.from).not.toBe(t.to)
      expect(t.year).toBeGreaterThanOrEqual(1990)
      expect(t.year).toBeLessThanOrEqual(2026)
      expect(t.fee === null || (t.fee >= 0 && t.fee <= 250)).toBe(true)
      expect(t.fact.length).toBeGreaterThan(0)
      expect(['GK', 'DF', 'MF', 'FW']).toContain(t.position)
    }
  })
  it('features Real Madrid and Barcelona', () => {
    const n = transfers.filter((t) => [t.from, t.to].some((c) => c === 'Real Madrid' || c === 'Barcelona')).length
    expect(n).toBeGreaterThanOrEqual(20)
  })
})

describe('pickTransferSession', () => {
  it('builds valid, non-repeating sessions', () => {
    for (let seed = 0; seed < 200; seed++) {
      const qs = pickTransferSession(createRng(seed), transfers, 5, hasPhoto)
      expect(qs).toHaveLength(5)
      expect(new Set(qs.map((q) => q.transferId)).size).toBe(5)
      for (const q of qs) {
        const t = transfers.find((x) => x.id === q.transferId)!
        if (q.type === 'transfer-fee') expect(t.fee).not.toBeNull()
        if (q.type === 'transfer-club') {
          expect(q.options).toHaveLength(4)
          expect(new Set(q.options).size).toBe(4)
          expect(q.options).toContain(t.to)
          expect(q.options).not.toContain(t.from)
          for (const o of q.options!) if (o !== t.to) expect(CLUB_POOL).toContain(o)
        }
        if (q.type === 'transfer-face') expect(hasPhoto(t.player)).toBe(true)
        if (q.type === 'transfer-player' || q.type === 'transfer-face') {
          expect(q.options).toHaveLength(4)
          const names = q.options!.map((id) => transfers.find((x) => x.id === id)!.player)
          expect(new Set(names).size).toBe(4)
          expect(q.options).toContain(t.id)
        }
      }
    }
  })
  it('almost always includes a face round', () => {
    let withFace = 0
    for (let seed = 0; seed < 200; seed++) if (pickTransferSession(createRng(seed), transfers, 5, hasPhoto).some((q) => q.type === 'transfer-face')) withFace++
    expect(withFace).toBeGreaterThan(190)
  })
  it('is deterministic for a seed', () => {
    expect(pickTransferSession(createRng(7), transfers)).toEqual(pickTransferSession(createRng(7), transfers))
  })
})
describe('player-images.json', () => {
  it('every photo exists, belongs to a transfer player and carries a full credit', () => {
    const names = new Set(transfers.map((t) => t.player))
    for (const p of playerImages) {
      expect(names.has(p.player)).toBe(true)
      expect(existsSync(join(process.cwd(), 'public', p.file))).toBe(true)
      expect(p.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
      expect(p.author.length).toBeGreaterThan(0)
      expect(p.license).toMatch(/^(CC BY|CC0|Public domain)/)
    }
    expect(playerImages.length).toBeGreaterThanOrEqual(25)
  })
})

describe('difficulty', () => {
  it('easy forgives more than hard', () => {
    expect(scoreFee(150, 100, feeTolerance('easy'))).toBeGreaterThan(scoreFee(150, 100, feeTolerance('normal')))
    expect(scoreFee(150, 100, feeTolerance('normal'))).toBeGreaterThan(scoreFee(150, 100, feeTolerance('hard')))
  })
  it('every level has enough content for a session and for practice', () => {
    for (const { id } of DIFFICULTIES) {
      const pool = transfersFor(transfers, id)
      expect(new Set(pool.map((t) => t.player)).size).toBeGreaterThanOrEqual(10)
      for (let seed = 0; seed < 50; seed++) expect(pickTransferSession(createRng(seed), pool)).toHaveLength(5)
      expect(matchesFor(matches, id).length).toBeGreaterThanOrEqual(15)
    }
  })
  it('hard has no difficulty-1 content, easy has no difficulty-3', () => {
    expect(transfersFor(transfers, 'hard').some((t) => t.difficulty === 1)).toBe(false)
    expect(transfersFor(transfers, 'easy').some((t) => t.difficulty === 3)).toBe(false)
  })
})

describe('leagues and recent focus', () => {
  it('has enough 2025–26 transfers for a session in every trending league', () => {
    expect(focusTransfers(transfers, { recent: true }).length).toBeGreaterThanOrEqual(15)
    for (const l of ['Premier League', 'Ligue 1', 'Saudi Pro League']) {
      const pool = focusTransfers(transfers, { leagues: [l] })
      expect(new Set(pool.map((t) => t.player)).size, l).toBeGreaterThanOrEqual(8)
    }
  })
  it('a move belongs to both clubs\' leagues', () => {
    const t = transfers.find((x) => x.id === 'barcola-liverpool-2026')!
    expect(transferLeagues(t).sort()).toEqual(['Ligue 1', 'Premier League'])
    expect(LEAGUES).toContain('Saudi Pro League')
  })
})


describe('face reveal', () => {
  it('starts tight, widens every step and gets tighter with difficulty', () => {
    for (const { id } of DIFFICULTIES) {
      const { zooms } = faceCrop(id)
      expect(zooms[0]).toBeGreaterThanOrEqual(3.5)
      for (let i = 1; i < zooms.length; i++) expect(zooms[i]).toBeLessThan(zooms[i - 1])
    }
    expect(faceCrop('hard').zooms[0]).toBeGreaterThan(faceCrop('normal').zooms[0])
    expect(faceCrop('normal').zooms[0]).toBeGreaterThan(faceCrop('easy').zooms[0])
    expect(faceCrop('hard').grey).toBe(true)
  })
  it('the clock covers every step', () => {
    for (const { id } of DIFFICULTIES) {
      const c = faceCrop(id)
      expect(limitMs('transfer-face')).toBe(c.zooms.length * c.stepMs)
    }
  })
  it('costs points per step and never rewards a wrong answer', () => {
    expect(scoreFace(true, 0, 'normal')).toBe(1000)
    expect(scoreFace(true, 3, 'normal')).toBe(700)
    expect(scoreFace(true, 5, 'hard')).toBe(400)
    expect(scoreFace(false, 0, 'easy')).toBe(0)
    expect(scoreFace(true, 2, 'hard')).toBeLessThan(scoreFace(true, 2, 'easy'))
  })
})

describe('plausible distractors', () => {
  it('club options stay in the buying club league', () => {
    const t = transfers.find((x) => x.id === 'wirtz-liverpool-2025')!
    for (let seed = 0; seed < 50; seed++) {
      const o = clubOptions(t, createRng(seed))
      expect(o.filter((c) => leagueOfClub(c) === 'Premier League').length).toBeGreaterThanOrEqual(3)
    }
  })
  it('player options prefer the same position', () => {
    const t = transfers.find((x) => x.id === 'wirtz-liverpool-2025')!
    for (let seed = 0; seed < 50; seed++) {
      const ids = playerOptions(t, transfers, createRng(seed))
      const same = ids.filter((id) => transfers.find((x) => x.id === id)!.position === t.position)
      expect(same.length).toBe(4)
    }
  })
})
