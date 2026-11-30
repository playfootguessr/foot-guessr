import { describe, expect, it } from 'vitest'
import { getPlayerImage } from './data'
import { isPassed, lessons, nextLesson, passMark } from './learn'

describe('lessons.json', () => {
  it('has unique ids and complete content', () => {
    expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length)
    expect(lessons.length).toBeGreaterThanOrEqual(8)
    for (const l of lessons) {
      expect(l.cards.length, l.id).toBeGreaterThanOrEqual(3)
      expect(l.quiz.length, l.id).toBeGreaterThanOrEqual(3)
      for (const c of l.cards) {
        expect(c.heading.length).toBeGreaterThan(0)
        expect(c.text.length).toBeGreaterThan(0)
        if (c.player) expect(getPlayerImage(c.player), c.player).toBeDefined()
      }
    }
  })
  it('every question has distinct options and a valid answer', () => {
    for (const l of lessons)
      for (const q of l.quiz) {
        expect(new Set(q.options).size, q.q).toBe(q.options.length)
        expect(q.options.length).toBeGreaterThanOrEqual(3)
        expect(q.answer).toBeGreaterThanOrEqual(0)
        expect(q.answer).toBeLessThan(q.options.length)
        expect(q.explain.length).toBeGreaterThan(0)
      }
  })
  it('does not always put the right answer in the same place', () => {
    const positions = new Set(lessons.flatMap((l) => l.quiz.map((q) => q.answer)))
    expect(positions.size).toBeGreaterThanOrEqual(3)
  })
})

describe('pass mark', () => {
  it('is two thirds, rounded up', () => {
    expect(passMark(3)).toBe(2)
    expect(passMark(4)).toBe(3)
    expect(isPassed(2, 3)).toBe(true)
    expect(isPassed(1, 3)).toBe(false)
  })
})

describe('nextLesson', () => {
  it('starts at the first lesson and skips finished ones', () => {
    expect(nextLesson([])?.id).toBe(lessons[0].id)
    expect(nextLesson([lessons[0].id])?.id).toBe(lessons[1].id)
    expect(nextLesson(lessons.map((l) => l.id))).toBeUndefined()
  })
  it('continues after a given lesson', () => {
    expect(nextLesson([], lessons[0].id)?.id).toBe(lessons[1].id)
  })
})