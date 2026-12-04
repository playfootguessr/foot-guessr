import { type TrophyKind, trophyFor } from './lib/competition'

/**
 * Original flat trophy drawings (not logos, not photos): one simple silhouette per competition family,
 * all in the same two-tone style so they read as a set. Decorative, so hidden from screen readers
 * unless a label is given.
 */
const GOLD = '#f2b632'
const GOLD_D = '#c98a14'
const SILVER = '#d7dfeb'
const SILVER_D = '#98a5ba'
const GREEN = '#2fb868'
const INK = '#0d1630'

function Art({ kind }: { kind: TrophyKind }) {
  switch (kind) {
    case 'world-cup':
      // a globe held up by two figures that sweep into a wide stem, malachite bands at the base
      return (
        <>
          <circle cx="32" cy="15" r="10" fill={GOLD} />
          <path d="M23 15h18M32 5v20M25.5 8.5q6.5 6.5 13 0M25.5 21.5q6.5-6.5 13 0" stroke={GOLD_D} strokeWidth="1.4" fill="none" />
          <path d="M22 27q10 3 20 0 4 14-6 22h-8Q18 41 22 27Z" fill={GOLD} />
          <path d="M26 30q6 2 12 0-1 10-5 17h-2q-4-7-5-17Z" fill={GOLD_D} opacity=".55" />
          <rect x="22" y="49" width="20" height="4" rx="1" fill={GREEN} />
          <rect x="19" y="53" width="26" height="5" rx="1.5" fill={GOLD_D} />
          <rect x="19" y="55" width="26" height="1.6" fill={GREEN} />
        </>
      )
    case 'champions':
      // big-eared cup: wide ear handles, narrow stem
      return (
        <>
          <path d="M18 12q-10 0-10 10t12 14M46 12q10 0 10 10T44 36" stroke={SILVER_D} strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M18 10h28q1 20-8 26-1 3-1 7h-10q0-4-1-7-9-6-8-26Z" fill={SILVER} />
          <path d="M24 12h6q-1 16 3 24h-2q-8-6-7-24Z" fill="#fff" opacity=".55" />
          <path d="M30 43h4l1 8h-6Z" fill={SILVER_D} />
          <rect x="22" y="51" width="20" height="4" rx="1.5" fill={SILVER_D} />
          <rect x="19" y="55" width="26" height="4" rx="1.5" fill={INK} stroke={SILVER_D} strokeWidth="1" />
          <path d="M32 18l1.9 3.8 4.1.6-3 2.9.7 4.1L32 27.4l-3.7 2 .7-4.1-3-2.9 4.1-.6Z" fill={INK} opacity=".75" />
        </>
      )
    case 'euro':
      // slim cup with a pointed lid and small handles
      return (
        <>
          <path d="M20 22q-8 0-8 7t10 9M44 22q8 0 8 7t-10 9" stroke={SILVER_D} strokeWidth="3.4" fill="none" strokeLinecap="round" />
          <path d="M32 3l4 6h-8Z" fill={SILVER} />
          <path d="M24 9h16l2 8H22Z" fill={SILVER_D} />
          <path d="M20 17h24q1 17-8 23h-8q-9-6-8-23Z" fill={SILVER} />
          <path d="M25 19h5q-1 12 2 19h-2q-7-5-5-19Z" fill="#fff" opacity=".55" />
          <path d="M29 40h6l1 12h-8Z" fill={SILVER_D} />
          <rect x="21" y="52" width="22" height="4" rx="1.5" fill={SILVER_D} />
          <rect x="18" y="56" width="28" height="3.5" rx="1.5" fill="#2b4fd8" />
        </>
      )
    case 'copa':
      // gold goblet, flared rim, sky-blue band
      return (
        <>
          <path d="M14 10h36q1 18-10 24-2 3-2 8h-12q0-5-2-8Q13 28 14 10Z" fill={GOLD} />
          <path d="M14 10h36l-.3 3H14.3Z" fill={GOLD_D} />
          <path d="M20 14h6q-1 12 4 19h-2q-9-6-8-19Z" fill="#fff" opacity=".4" />
          <path d="M16 21q16 6 32 0v4q-16 6-32 0Z" fill="#59b8f0" />
          <path d="M28 42h8l1 9h-10Z" fill={GOLD_D} />
          <rect x="21" y="51" width="22" height="4" rx="1.5" fill={GOLD} />
          <rect x="18" y="55" width="28" height="4.5" rx="1.5" fill="#59b8f0" />
        </>
      )
    case 'afcon':
      // angular gold cup with a diamond ornament, red-gold-green base
      return (
        <>
          <path d="M17 18q-8 1-7 8t13 8M47 18q8 1 7 8t-13 8" stroke={GOLD_D} strokeWidth="3.4" fill="none" strokeLinecap="round" />
          <path d="M16 8h32l-3 22q-2 6-8 9h-10q-6-3-8-9Z" fill={GOLD} />
          <path d="M22 11h6q-1 14 3 24h-2q-8-5-7-24Z" fill="#fff" opacity=".4" />
          <path d="M32 14l7 9-7 9-7-9Z" fill={GREEN} />
          <path d="M32 18l3.4 5-3.4 5-3.4-5Z" fill={GOLD} />
          <path d="M28 39h8l1 12h-10Z" fill={GOLD_D} />
          <rect x="20" y="51" width="24" height="3" fill="#db5049" />
          <rect x="20" y="54" width="24" height="3" fill={GOLD} />
          <rect x="20" y="57" width="24" height="3" fill={GREEN} />
        </>
      )
    default:
      // plain cup
      return (
        <>
          <path d="M18 14q-9 0-9 8t11 12M46 14q9 0 9 8t-11 12" stroke={GOLD_D} strokeWidth="3.4" fill="none" strokeLinecap="round" />
          <path d="M18 8h28q1 20-8 26-2 3-2 8h-8q0-5-2-8-9-6-8-26Z" fill={GOLD} />
          <path d="M23 11h6q-1 14 3 21h-2q-8-5-7-21Z" fill="#fff" opacity=".4" />
          <rect x="22" y="48" width="20" height="4" rx="1.5" fill={GOLD_D} />
          <rect x="19" y="52" width="26" height="5" rx="1.5" fill={INK} stroke={GOLD_D} strokeWidth="1" />
        </>
      )
  }
}

/** A trophy drawing on its own (use `label` when it carries meaning rather than decoration). */
export function Trophy({ kind, size = 48, label }: { kind: TrophyKind; size?: number; label?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
      <Art kind={kind} />
    </svg>
  )
}

/** The trophy for a competition, in the shared icon tile. */
export function CompetitionIcon({ competition, size = 28 }: { competition: string; size?: number }) {
  return (
    <span className="icon-tile" style={{ width: size + 10, height: size + 10 }}>
      <Trophy kind={trophyFor(competition)} size={size} />
    </span>
  )
}

/** A large, quiet trophy used as the picture for a topic that has no photo. */
export function TrophyCover({ kind = 'world-cup' }: { kind?: TrophyKind }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 flex items-center justify-end bg-gradient-to-br from-grass/40 via-[#10234a] to-[#060b1e] pe-6">
      <Trophy kind={kind} size={96} />
    </div>
  )
}
