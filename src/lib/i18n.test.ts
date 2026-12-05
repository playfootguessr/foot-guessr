import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { AR } from './ar'
import { DIFFICULTIES } from './difficulty'
import { setLang, t } from './i18n'
import { numberTarget } from './numberTarget'
import { matches } from './data'
import { BADGES, nationalities, STEP_HINT, STEP_TITLE, creation, legacies, stages } from './career'
import { ROUND_LABELS } from './practice'
import { ASK_TEXT, INVEST_TEXT, ODDS_TEXT } from './career-moves'
import { DAILY_BADGES } from './badges'
import { DRILLS } from './pitch'
import { ATTRS } from './career-attrs'
import { STYLES, divisionName } from './career-league'

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return files(p)
    return /\.tsx?$/.test(name) && !/\.test\./.test(name) ? [p] : []
  })

/** Every sentence written directly inside t('...') or t("..."). */
const literal = files(join(process.cwd(), 'src')).flatMap((f) =>
  [...readFileSync(f, 'utf8').matchAll(/(?<![\w.])t\(\s*('((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)")/g)].map((m) => m[2] ?? m[3]),
)
/** Sentences that reach t() through a variable. */
const listed = [
  ...Object.values(ROUND_LABELS),
  ...DIFFICULTIES.flatMap((d) => [d.label, d.blurb]),
  ...matches.flatMap((m) => [numberTarget(m, () => 0)?.prompt, numberTarget(m, () => 0.99)?.prompt].filter((p) => p !== undefined)),
  'Rookie', 'Pundit', 'Legend',
  ...Object.values(STEP_TITLE), ...Object.values(STEP_HINT), ...BADGES.map((b) => b.label), ...legacies.flatMap((l) => [l.label, l.text]),
  ...stages.map((x) => x.label), ...[...creation.origin, ...creation.youth, ...creation.entourage, ...creation.dream].flatMap((o) => [o.label, o.blurb]),
  ...new Set(nationalities.map((n) => n.region)), 'Overall', 'Carries you', 'Costs you',
  'League title', 'Continental cup', 'Stats', 'Honours', 'Seasons played', 'Trophies', 'Football rules you got right', 'Money earned', 'Childhood dream',
  ...Object.values(INVEST_TEXT).flatMap((x) => [x.label, x.blurb]), ...Object.values(ASK_TEXT), ...Object.values(ODDS_TEXT),
  'They agreed.', 'They counter with a small wage rise.', 'They walked away. The offer is withdrawn.', 'Request granted. Clubs are calling.', 'Request refused. The dressing room is cold.', 'Net worth',
  ...DAILY_BADGES.flatMap((b) => [b.label, b.blurb]),
  ...DRILLS.flatMap((d) => [d.label, d.blurb]), ...ATTRS.map((a) => a.label), 'Attributes', 'Right', 'Left',
  'GOAL!', 'Saved!', 'Off the post!', 'Off the bar!', 'Wide', 'Over the bar', 'Blocked by the wall', 'Dodged!', 'Close call!', 'Over it!', 'Hit!',
  ...STYLES.flatMap((x) => [x.label, x.blurb]), ...[1, 2, 3, 4, 5].map(divisionName),
  'Perfect!', 'Great!', 'Not bad', 'Close-ish', 'Unlucky', 'goalkeeper', 'defender', 'midfielder', 'forward',
]
const placeholders = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort()

describe('Arabic interface', () => {
  afterEach(() => setLang('en'))

  it('finds the sentences in the code', () => expect(literal.length).toBeGreaterThan(100))
  it('translates every sentence the code uses', () => {
    expect([...new Set([...literal, ...listed])].filter((k) => !AR[k])).toEqual([])
  })
  it('keeps the same blanks to fill in', () => {
    for (const [key, value] of Object.entries(AR)) expect(placeholders(value), key).toEqual(placeholders(key))
  })
  it('is used only when chosen, and isolates names inside the sentence', () => {
    expect(t('Round {n} of {total}', { n: 1, total: 5 })).toBe('Round 1 of 5')
    setLang('ar')
    expect(t('Round {n} of {total}', { n: 1, total: 5 })).toBe('الجولة \u20681\u2069 من \u20685\u2069')
  })
})
