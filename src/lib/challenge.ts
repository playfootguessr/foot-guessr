import { t } from './i18n'
import { MAX_ROUND_POINTS } from './timing'

/** A friend's daily score, packed into the link's #fragment (which is never sent to any server). */
export type Challenge = { dayNo: number; total: number }

const MAX_TOTAL = 5 * MAX_ROUND_POINTS

export function challengeUrl(baseUrl: string, { dayNo, total }: Challenge): string {
  return `${baseUrl}#challenge=${dayNo}.${total}`
}

/** Null for anything that is not a well-formed, possible score. */
export function parseChallenge(hash: string): Challenge | null {
  const m = hash.match(/^#challenge=(\d{1,5})\.(\d{1,4})$/)
  if (!m) return null
  const dayNo = Number(m[1])
  const total = Number(m[2])
  return dayNo >= 1 && total <= MAX_TOTAL ? { dayNo, total } : null
}

export function challengeText(c: Challenge, baseUrl: string): string {
  const line = t('I scored {score}/{max} on Football Guessr #{day}. Can you beat me?', {
    score: c.total.toLocaleString('en-US'),
    max: MAX_TOTAL.toLocaleString('en-US'),
    day: c.dayNo,
  })
  return `${line}\n${challengeUrl(baseUrl, c)}`
}

/** What to tell the challenged player, before and after they play. */
export function challengeMessage(c: Challenge, todayNo: number, myTotal: number | null): string {
  const theirs = c.total.toLocaleString('en-US')
  if (c.dayNo !== todayNo) return t('A friend scored {theirs} on puzzle #{day}. Today is #{today}: play it and send your score back.', { theirs, day: c.dayNo, today: todayNo })
  if (myTotal === null) return t("A friend scored {theirs} on today's puzzle. Can you beat it?", { theirs })
  if (myTotal === c.total) return t('Level with your friend on {theirs}!', { theirs })
  const gap = Math.abs(myTotal - c.total).toLocaleString('en-US')
  return myTotal > c.total ? t("You beat your friend's {theirs} by {gap}!", { theirs, gap }) : t("Your friend's {theirs} is still ahead by {gap}.", { theirs, gap })
}
