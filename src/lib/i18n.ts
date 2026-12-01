/**
 * Interface languages. The English sentence is the key: `t('Next')`. Arabic lives in `ar.ts`, and a test
 * checks that every key used in the code has a translation. Match, player, stadium and lesson content
 * stays as written in the data.
 */
import { AR } from './ar'

export type Lang = 'en' | 'ar'

let current: Lang = 'en'
/** Set by App before it renders, so every component reads the same language. */
export const setLang = (lang: Lang) => {
  current = lang
}
export const getLang = () => current

/** Keeps a name or a number in its own direction inside an Arabic sentence. */
const isolate = (s: string) => `⁨${s}⁩`
/** For text that must read left to right as a whole, such as "Spain 1-0 Italy". */
export const ltr = (s: string) => (current === 'ar' ? `⁦${s}⁩` : s)

export function t(key: string, vars: Record<string, string | number> = {}): string {
  const text = current === 'ar' ? (AR[key] ?? key) : key
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = vars[name]
    if (value === undefined) return whole
    return current === 'ar' ? isolate(String(value)) : String(value)
  })
}
