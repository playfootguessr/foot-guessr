import { useEffect, useState } from 'react'
import kits from './data/kits.json'
import { t } from './lib/i18n'
import { Confetti } from './ui'

/**
 * Something happens once the points have counted up: a perfect answer lights the floodlights and throws confetti in
 * the team's kit colours, a near-perfect one throws the confetti, and a zero brings a linesman's offside flag in from
 * the edge of the screen. Every layer is fixed above the page, short and transform/opacity only, so nothing animates
 * under a blurred card.
 */

const KITS = kits as unknown as Record<string, string[] | string>
/** A team's kit colours (decoration only), or nothing when the team is not listed. */
export function kitOf(team?: string | null): string[] | undefined {
  const k = team ? KITS[team] : undefined
  return Array.isArray(k) ? k : undefined
}

/** How long the score takes to count up in the reveal (CountUp), so the moment lands with it. */
const LAND_MS = 720

export function ScoreMoment({ score, team }: { score: number; team?: string | null }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setOn(true), LAND_MS)
    return () => clearTimeout(id)
  }, [])
  if (!on) return null
  const kit = kitOf(team)
  if (score >= 1000) return (
    <>
      <Floodlights />
      <Confetti count={64} colors={kit} />
    </>
  )
  if (score >= 900) return <Confetti colors={kit} />
  if (score === 0) return <OffsideFlag />
  return null
}

/** Two banks of floodlights flicker on over the screen, hold, and fade. */
export function Floodlights() {
  return (
    <div aria-hidden="true" className="floodlights pointer-events-none fixed inset-0 z-[45] overflow-hidden">
      <span className="flood-beam flood-beam-a" />
      <span className="flood-beam flood-beam-b" />
      <span className="flood-lamps flood-lamps-a" />
      <span className="flood-lamps flood-lamps-b" />
    </div>
  )
}

/** A linesman's hand comes in from the edge, raises the chequered flag and waves it. */
export function OffsideFlag() {
  return (
    <div aria-hidden="true" className="offside pointer-events-none fixed inset-x-0 top-[16%] z-[45] h-40 overflow-hidden">
      <div className="offside-arm absolute bottom-0 end-0 h-40 w-36">
        <svg viewBox="0 0 120 140" className="offside-svg h-full w-full">
          <defs>
            <pattern id="chk" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#facc15" />
              <rect width="6" height="6" fill="#dc2626" />
              <rect x="6" y="6" width="6" height="6" fill="#dc2626" />
            </pattern>
          </defs>
          {/* sleeve and hand */}
          <path d="M120 120 L84 108 L80 124 L120 138 Z" fill="#111827" />
          <path d="M120 116 L86 104" stroke="#fde047" strokeWidth="3" />
          <ellipse cx="78" cy="110" rx="10" ry="8" fill="#d6a27a" />
          {/* stick and flag, waving from the grip */}
          <g className="offside-wave">
            <rect x="72" y="22" width="4" height="96" rx="2" fill="#e5e7eb" />
            <path d="M28 22 Q48 16 72 24 L72 58 Q50 52 28 58 Z" fill="url(#chk)" stroke="#7f1d1d" strokeWidth="1" />
          </g>
        </svg>
        <span className="offside-tag absolute -top-1 end-24 rounded-md bg-[#dc2626] px-2 py-0.5 text-sm font-extrabold uppercase text-white shadow-lg">{t('Offside!')}</span>
      </div>
    </div>
  )
}

/** The speed bonus as a stopwatch whose lid cracks open and lets the bonus out. */
export function Stopwatch() {
  return (
    <svg viewBox="0 0 24 24" className="stopwatch me-1 inline-block h-4 w-4 align-[-3px]" aria-hidden="true">
      <circle cx="12" cy="14" r="8" fill="#1f2937" stroke="#fbbf24" strokeWidth="2" />
      <path d="M12 14 L12 9" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" className="stopwatch-hand" />
      <path className="stopwatch-crack" d="M7 10 L10 13 L8.5 15 L11 18" fill="none" stroke="#fde68a" strokeWidth="1.2" />
      <g className="stopwatch-lid">
        <rect x="9.5" y="2" width="5" height="3" rx="1" fill="#fbbf24" />
        <path d="M6 6.5 A8 8 0 0 1 18 6.5" fill="none" stroke="#fbbf24" strokeWidth="2" />
      </g>
    </svg>
  )
}
