import data from '../data/season.json'

export type Meters = { form: number; fans: number; rep: number }
export type Effects = Meters
export type SeasonOption = { text: string; effects: Effects; result: string; correct?: boolean }
export type Scenario = { id: string; month: string; scene: string; title: string; text: string; knowledge?: string; options: SeasonOption[] }
export type Position = { id: string; label: string; emoji: string; blurb: string; start: Meters }
export type Ending = { id: string; label: string; emoji: string; min: number; text: string }

export const positions = data.positions as Position[]
export const scenarios = data.scenarios as Scenario[]
export const endings = data.endings as Ending[]

const clamp = (n: number) => Math.max(0, Math.min(100, n))

/** Apply one choice's effects, keeping every meter between 0 and 100. */
export function apply(m: Meters, e: Effects): Meters {
  return { form: clamp(m.form + e.form), fans: clamp(m.fans + e.fans), rep: clamp(m.rep + e.rep) }
}

/** The season's ending: the total decides the tier; in the middle tier the strongest meter gives the flavour. */
export function endingFor(m: Meters): Ending {
  const total = m.form + m.fans + m.rep
  const top = endings.find((e) => e.id === 'legend')!
  if (total >= top.min) return top
  if (total >= 195) {
    const key = m.fans >= m.form && m.fans >= m.rep ? 'fans' : m.form >= m.rep ? 'form' : 'rep'
    return endings.find((e) => e.id === key)!
  }
  return endings.filter((e) => !['form', 'fans', 'rep', 'legend'].includes(e.id)).find((e) => total >= e.min)!
}

/** Number of knowledge scenarios answered correctly. */
export const knowledgeScore = (picks: number[]) =>
  scenarios.reduce((n, s, i) => n + (s.knowledge && picks[i] !== undefined && s.options[picks[i]]?.correct ? 1 : 0), 0)

export const knowledgeTotal = scenarios.filter((s) => s.knowledge).length

export function shareText(e: Ending, m: Meters, url: string): string {
  return `Football Guessr · My season: ${e.emoji} ${e.label} (Form ${m.form} · Fans ${m.fans} · Respect ${m.rep})\n${url}`
}
