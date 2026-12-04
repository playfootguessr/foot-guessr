import { describe, expect, it } from 'vitest'
import { trophyFor } from './competition'
import { barWidth, roundRows } from './shareCard'
import { migrate } from './progress'

describe('trophyFor', () => {
  it('maps competition families to a drawing', () => {
    expect(trophyFor('FIFA World Cup')).toBe('world-cup')
    expect(trophyFor('European Cup')).toBe('champions')
    expect(trophyFor('UEFA Champions League')).toBe('champions')
    expect(trophyFor('UEFA European Championship')).toBe('euro')
    expect(trophyFor('Copa América')).toBe('copa')
    expect(trophyFor('Africa Cup of Nations')).toBe('afcon')
    expect(trophyFor('La Liga')).toBe('cup')
  })
})

describe('share card layout', () => {
  it('lays the rows out inside the card without overlap', () => {
    const rows = roundRows(5)
    expect(rows).toHaveLength(5)
    rows.slice(1).forEach((r, i) => expect(r.y).toBeGreaterThanOrEqual(rows[i].y + rows[i].h))
    expect(rows[4].y + rows[4].h).toBeLessThanOrEqual(1230)
    expect(roundRows(0)).toEqual([])
  })
  it('scales bars and clamps them', () => {
    expect(barWidth(500, 400)).toBe(200)
    expect(barWidth(-5, 400)).toBe(0)
    expect(barWidth(5000, 400)).toBe(400)
  })
})

describe('saved badges', () => {
  it('keeps only string ids', () => {
    expect(migrate({ days: {}, badges: ['a', 3, 'b'] })?.badges).toEqual(['a', 'b'])
    expect(migrate({ days: {} })?.badges).toBeUndefined()
  })
})
