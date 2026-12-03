import { describe, expect, it } from 'vitest'
import { apply, endingFor, endings, knowledgeScore, knowledgeTotal, positions, scenarios, shareText } from './season'

describe('season mode', () => {
  it('has ten scenarios with two or three choices each', () => {
    expect(scenarios).toHaveLength(10)
    for (const s of scenarios) {
      expect(s.options.length).toBeGreaterThanOrEqual(2)
      expect(s.options.length).toBeLessThanOrEqual(3)
      if (s.knowledge) expect(s.options.filter((o) => o.correct)).toHaveLength(1)
    }
  })
  it('keeps meters between 0 and 100', () => {
    expect(apply({ form: 98, fans: 3, rep: 50 }, { form: 10, fans: -10, rep: 0 })).toEqual({ form: 100, fans: 0, rep: 50 })
  })
  it('starts are balanced and every ending is reachable', () => {
    for (const p of positions) expect(p.start.form + p.start.fans + p.start.rep).toBe(156)
    const probes: Record<string, { form: number; fans: number; rep: number }> = {
      legend: { form: 90, fans: 90, rep: 90 },
      form: { form: 80, fans: 60, rep: 60 },
      fans: { form: 60, fans: 80, rep: 60 },
      rep: { form: 60, fans: 60, rep: 80 },
      rising: { form: 55, fans: 50, rep: 50 },
      squad: { form: 40, fans: 40, rep: 40 },
      youth: { form: 10, fans: 10, rep: 10 },
    }
    for (const e of endings) expect(endingFor(probes[e.id]).id).toBe(e.id)
  })
  it('the best and the worst season end differently', () => {
    const start = { form: 50, fans: 50, rep: 50 }
    const best = scenarios.reduce((m, s) => {
      const top = s.options.reduce((a, o) => (o.effects.form + o.effects.fans + o.effects.rep > a.effects.form + a.effects.fans + a.effects.rep ? o : a))
      return apply(m, top.effects)
    }, start)
    const worst = scenarios.reduce((m, s) => {
      const low = s.options.reduce((a, o) => (o.effects.form + o.effects.fans + o.effects.rep < a.effects.form + a.effects.fans + a.effects.rep ? o : a))
      return apply(m, low.effects)
    }, start)
    expect(endingFor(best).id).not.toBe(endingFor(worst).id)
  })
  it('counts knowledge answers', () => {
    const picks = scenarios.map((s) => Math.max(0, s.options.findIndex((o) => o.correct)))
    expect(knowledgeScore(picks)).toBe(knowledgeTotal)
    expect(knowledgeScore(scenarios.map((s) => s.options.findIndex((o) => !o.correct)))).toBe(0)
  })
  it('share text names the ending', () => {
    expect(shareText(endings[0], { form: 80, fans: 80, rep: 80 }, 'https://x.y/')).toContain('Club legend')
  })
})
