import { t } from './i18n'
/** 🟩 700+, 🟨 300-699, 🟥 under 300. */
export function squareFor(score: number): string {
  return score >= 700 ? '🟩' : score >= 300 ? '🟨' : '🟥'
}

/** `perRound` is the most one round can earn (1000 accuracy + 100 speed bonus = 1100 by default). */
export function shareText(dayNo: number, total: number, scores: readonly number[], url: string, perRound = 1100, streak = 0): string {
  const max = scores.length * perRound
  const fire = streak >= 2 ? `\n${t('🔥 {streak}-day streak', { streak })}` : ''
  return `Football Guessr #${dayNo} · ${total.toLocaleString('en-US')}/${max.toLocaleString('en-US')} ${scores.map(squareFor).join('')}${fire}\n${url}`
}
