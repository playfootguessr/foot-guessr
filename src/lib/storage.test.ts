import { beforeEach, describe, expect, it } from 'vitest'
import { navAction } from './nav'
import { STORAGE_VERSION, loadProgress, migrate, recordDay, resetProgress, resumeResults, saveProgress, withInProgress } from './progress'
import type { DayResult } from './progress'

const day = (total: number): DayResult => ({ total, squares: '', rounds: [] })

class MemoryStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
}

describe('navAction', () => {
  it('pushes one entry from Home', () => expect(navAction(undefined, 'daily')).toBe('push'))
  it('replaces between two non-Home screens, so history never stacks', () => {
    expect(navAction('daily', 'results')).toBe('replace')
    expect(navAction('career', 'season')).toBe('replace')
    expect(navAction('season', 'career')).toBe('replace')
  })
  it('goes back one step to Home, and does nothing when already at Home', () => {
    expect(navAction('results', 'home')).toBe('back')
    expect(navAction(undefined, 'home')).toBe('none')
  })
  it('does nothing for the screen already shown', () => expect(navAction('daily', 'daily')).toBe('none'))
  it('Home after Daily -> Results is a single step back (never a stale Daily entry)', () => {
    // simulate: stack = [home]; daily pushes; results replaces; home pops
    const stack: (string | undefined)[] = [undefined]
    const go = (to: string) => {
      const a = navAction(stack[stack.length - 1], to)
      if (a === 'push') stack.push(to)
      else if (a === 'replace') stack[stack.length - 1] = to
      else if (a === 'back') stack.pop()
      return stack[stack.length - 1] ?? 'home'
    }
    go('daily')
    go('results')
    expect(go('home')).toBe('home')
  })
})

describe('recordDay', () => {
  it('saves a new day and clears in-progress', () => {
    const p = withInProgress({ days: {} }, '2026-01-02', [{ score: 500 }])
    const next = recordDay(p, '2026-01-02', day(4000))
    expect(next.days['2026-01-02'].total).toBe(4000)
    expect(next.inProgress).toBeUndefined()
  })
  it('never overwrites a day that was already played', () => {
    const p = { days: { '2026-01-02': day(4000) } }
    expect(recordDay(p, '2026-01-02', day(10)).days['2026-01-02'].total).toBe(4000)
  })
})

describe('resume mid-daily', () => {
  it('resumes only today, only while unfinished', () => {
    const p = withInProgress({ days: {} }, '2026-01-02', [{ score: 1000, bonus: 50 }, { score: 0 }])
    expect(resumeResults(p, '2026-01-02', 5)).toHaveLength(2)
    expect(resumeResults(p, '2026-01-03', 5)).toEqual([])
    expect(resumeResults(p, '2026-01-02', 2)).toEqual([])
    expect(resumeResults({ ...p, days: { '2026-01-02': day(1) } }, '2026-01-02', 5)).toEqual([])
  })
})

describe('loading saved data', () => {
  beforeEach(() => {
    ;(globalThis as { localStorage: unknown }).localStorage = new MemoryStorage()
  })
  it('reads an old unversioned save and stamps the version on save', () => {
    localStorage.setItem('football-guessr:v1', JSON.stringify({ days: { '2026-01-01': day(100) }, lang: 'ar' }))
    const p = loadProgress()
    expect(p.days['2026-01-01'].total).toBe(100)
    expect(p.lang).toBe('ar')
    saveProgress(p)
    expect(JSON.parse(localStorage.getItem('football-guessr:v1')!).v).toBe(STORAGE_VERSION)
  })
  it('drops corrupt fields but keeps the rest', () => {
    const p = migrate({ days: { a: day(5), b: 'junk' }, career: { age: 'x' }, careerStats: 7, learned: [1, 'ok'], lang: 'fr', inProgress: { day: 3 } })!
    expect(Object.keys(p.days)).toEqual(['a'])
    expect(p.career).toBeUndefined()
    expect(p.careerStats).toBeUndefined()
    expect(p.learned).toEqual(['ok'])
    expect(p.lang).toBeUndefined()
    expect(p.inProgress).toBeUndefined()
  })
  it('starts fresh on garbage or invalid JSON', () => {
    localStorage.setItem('football-guessr:v1', '{not json')
    expect(loadProgress().days).toEqual({})
    localStorage.setItem('football-guessr:v1', '[1,2]')
    expect(loadProgress().days).toEqual({})
  })
  it('resetProgress erases the save', () => {
    saveProgress({ days: { x: day(1) } })
    resetProgress()
    expect(loadProgress().days).toEqual({})
  })
})

import { PIN_START, movePin } from './mapPin'
describe('movePin (keyboard map pin)', () => {
  it('first arrow drops the pin at the start', () => expect(movePin(null, 'ArrowUp')).toEqual(PIN_START))
  it('moves 10 degrees, 1 with fine', () => {
    expect(movePin([0, 0], 'ArrowRight')).toEqual([0, 10])
    expect(movePin([0, 0], 'ArrowUp', true)).toEqual([1, 0])
  })
  it('clamps latitude and wraps longitude', () => {
    expect(movePin([84, 0], 'ArrowUp')![0]).toBe(85)
    expect(movePin([0, 175], 'ArrowRight')![1]).toBe(-175)
    expect(movePin([0, -175], 'ArrowLeft')![1]).toBe(175)
  })
  it('ignores other keys', () => expect(movePin([0, 0], 'a')).toBeNull())
})
