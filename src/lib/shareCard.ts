import { scoreColorOf } from './scoreColor'

/** Everything the saved-image card shows. Text is already translated by the caller. */
export type SummaryCard = {
  title: string
  total: number
  max: number
  outOf: string
  rank: string
  streak: string
  rounds: { label: string; score: number; bonus: number }[]
  footer: string
  rtl: boolean
}

export const CARD_W = 1080
export const CARD_H = 1350

type Row = { y: number; h: number }

/** Vertical layout of the round rows: pure so it can be tested without a canvas. */
export function roundRows(count: number, top = 760, bottom = 1230): Row[] {
  if (count <= 0) return []
  const gap = 14
  const h = Math.min(96, Math.floor((bottom - top - gap * (count - 1)) / count))
  return Array.from({ length: count }, (_, i) => ({ y: top + i * (h + gap), h }))
}

/** Width of a score bar for a 0-1000 score inside `full` pixels. */
export const barWidth = (score: number, full: number) => Math.round(full * Math.max(0, Math.min(1, score / 1000)))

const DISPLAY = '"Barlow Condensed", "Noto Kufi Arabic", "Poppins", system-ui, sans-serif'
const BODY = '"Poppins", "Cairo", system-ui, sans-serif'

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}

/** Draws the card with the Canvas 2D API only: no images, no network. */
export function drawSummaryCard(canvas: HTMLCanvasElement, m: SummaryCard): void {
  canvas.width = CARD_W
  canvas.height = CARD_H
  const c = canvas.getContext('2d')
  if (!c) return
  const rtl = m.rtl
  c.direction = rtl ? 'rtl' : 'ltr'
  const padX = 72
  const startX = rtl ? CARD_W - padX : padX
  const endX = rtl ? padX : CARD_W - padX
  const align = (end: boolean): CanvasTextAlign => (end ? (rtl ? 'left' : 'right') : rtl ? 'right' : 'left')

  // Background: navy with a pitch-green glow and a halftone dot grid.
  const bg = c.createLinearGradient(0, 0, 0, CARD_H)
  bg.addColorStop(0, '#0d1630')
  bg.addColorStop(1, '#060b1e')
  c.fillStyle = bg
  c.fillRect(0, 0, CARD_W, CARD_H)
  const glow = c.createRadialGradient(CARD_W * 0.85, 120, 20, CARD_W * 0.85, 120, 640)
  glow.addColorStop(0, 'rgba(47,184,104,0.38)')
  glow.addColorStop(1, 'rgba(47,184,104,0)')
  c.fillStyle = glow
  c.fillRect(0, 0, CARD_W, CARD_H)
  c.fillStyle = 'rgba(246,240,224,0.06)'
  for (let y = 10; y < CARD_H; y += 18) for (let x = 10; x < CARD_W; x += 18) c.fillRect(x, y, 2.4, 2.4)
  // Pitch markings
  c.strokeStyle = 'rgba(246,240,224,0.10)'
  c.lineWidth = 4
  c.beginPath()
  c.arc(CARD_W / 2, 560, 200, 0, Math.PI * 2)
  c.moveTo(0, 560)
  c.lineTo(CARD_W, 560)
  c.stroke()

  // Frame
  c.strokeStyle = 'rgba(246,240,224,0.28)'
  c.lineWidth = 3
  roundRect(c, 28, 28, CARD_W - 56, CARD_H - 56, 36)
  c.stroke()

  // Header
  c.fillStyle = '#6ee7a0'
  c.font = `800 44px ${DISPLAY}`
  c.textAlign = align(false)
  c.textBaseline = 'alphabetic'
  c.fillText('FOOTBALL GUESSR', startX, 130)
  c.fillStyle = '#f6f0e0'
  c.font = `800 88px ${DISPLAY}`
  c.fillText(m.title, startX, 225)

  // Score
  c.textAlign = 'center'
  c.fillStyle = '#f6f0e0'
  c.font = `800 250px ${DISPLAY}`
  c.fillText(m.total.toLocaleString('en-US'), CARD_W / 2, 520)
  c.fillStyle = 'rgba(246,240,224,0.8)'
  c.font = `600 40px ${BODY}`
  c.fillText(m.outOf, CARD_W / 2, 585)
  c.fillStyle = '#fbbf24'
  c.font = `800 62px ${DISPLAY}`
  c.fillText(m.rank, CARD_W / 2, 665)
  if (m.streak) {
    c.fillStyle = '#fbbf24'
    c.font = `600 34px ${BODY}`
    c.fillText(m.streak, CARD_W / 2, 715)
  }

  // Rounds
  const rows = roundRows(m.rounds.length)
  m.rounds.forEach((r, i) => {
    const { y, h } = rows[i]
    c.fillStyle = 'rgba(246,240,224,0.08)'
    roundRect(c, padX, y, CARD_W - padX * 2, h, 22)
    c.fill()
    const col = scoreColorOf(r.score)
    const bar = CARD_W - padX * 2 - 60
    const w = barWidth(r.score, bar)
    c.fillStyle = col
    roundRect(c, rtl ? CARD_W - padX - 30 - w : padX + 30, y + h - 22, Math.max(w, 6), 8, 4)
    c.fill()
    c.fillStyle = '#f6f0e0'
    c.font = `700 34px ${BODY}`
    c.textAlign = align(false)
    c.fillText(m.rounds[i].label, startX + (rtl ? -30 : 30), y + h / 2 - 2)
    c.fillStyle = col
    c.font = `800 46px ${DISPLAY}`
    c.textAlign = align(true)
    c.direction = 'ltr' // numbers read left to right even on the Arabic card
    c.fillText(String(r.score) + (r.bonus > 0 ? `  +${r.bonus}` : ''), endX + (rtl ? 30 : -30), y + h / 2 + 6)
    c.direction = rtl ? 'rtl' : 'ltr'
  })

  // Footer
  c.fillStyle = 'rgba(246,240,224,0.7)'
  c.font = `500 32px ${BODY}`
  c.textAlign = 'center'
  c.fillText(m.footer, CARD_W / 2, CARD_H - 70)
}

/**
 * Hands the finished card to the player: the phone's share sheet (with the picture as a file) when the browser
 * supports it, otherwise a normal download. Nothing is uploaded; the file never leaves the device unless the
 * player chooses an app in the share sheet. Resolves to what happened.
 */
export async function saveCardImage(canvas: HTMLCanvasElement, filename: string): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) return 'failed'
  const file = new File([blob], filename, { type: 'image/png' })
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] })
      return 'shared'
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return 'shared' // the player closed the sheet: not an error
    // fall through to the download
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  return 'downloaded'
}
