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
  return `I scored ${c.total.toLocaleString('en-US')}/${MAX_TOTAL.toLocaleString('en-US')} on Football Guessr #${c.dayNo}. Can you beat me?\n${challengeUrl(baseUrl, c)}`
}

/** The invitation sent from the home screen. Once today's game is played it carries the score to beat. */
export function inviteText(baseUrl: string, dayNo: number, myTotal: number | null): string {
  if (myTotal !== null) return challengeText({ dayNo, total: myTotal }, baseUrl)
  return `Play Football Guessr with me: 5 football questions a day, the same for everyone. Who scores higher?
${baseUrl}`
}

/** What to tell the challenged player, before and after they play. */
export function challengeMessage(c: Challenge, todayNo: number, myTotal: number | null): string {
  const theirs = c.total.toLocaleString('en-US')
  if (c.dayNo !== todayNo) return `A friend scored ${theirs} on puzzle #${c.dayNo}. Today is #${todayNo}: play it and send your score back.`
  if (myTotal === null) return `A friend scored ${theirs} on today's puzzle. Can you beat it?`
  if (myTotal === c.total) return `Level with your friend on ${theirs}!`
  const gap = Math.abs(myTotal - c.total).toLocaleString('en-US')
  return myTotal > c.total ? `You beat your friend's ${theirs} by ${gap}!` : `Your friend's ${theirs} is still ahead by ${gap}.`
}
