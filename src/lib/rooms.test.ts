import { describe, expect, it } from 'vitest'
import { pickDaily } from './daily'
import { images, matches } from './data'
import { createRng } from './rng'
import { newRoomCode, parseRoomCode, roomSeed } from './rooms'

describe('rooms', () => {
  it('makes codes that can be typed back', () => {
    const rng = createRng(1)
    for (let i = 0; i < 200; i++) {
      const code = newRoomCode(rng)
      expect(parseRoomCode(code)).toBe(code)
    }
  })
  it('forgives case, spaces and dashes, and rejects the rest', () => {
    expect(parseRoomCode(' ab-c2 3 ')).toBe('ABC23')
    for (const bad of ['', 'ABC2', 'ABC234', 'ABC0O', 'AB!23']) expect(parseRoomCode(bad)).toBeNull()
  })
  it('gives everyone with the same code the same 5 questions', () => {
    const play = (code: string) => pickDaily(roomSeed(code), { matches, images })
    expect(play('ABC23')).toEqual(play('ABC23'))
    expect(play('ABC23')).toHaveLength(5)
    expect(play('ABC23')).not.toEqual(play('XYZ79'))
  })
  it('can build a game for any code', () => {
    const rng = createRng(2)
    for (let i = 0; i < 100; i++) expect(pickDaily(roomSeed(newRoomCode(rng)), { matches, images })).toHaveLength(5)
  })
})
