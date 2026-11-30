export type Scorer = { player: string; team: string; minute: number }

export type Match = {
  id: string
  competition: string
  stage: string
  date: string
  year: number
  home: string
  away: string
  score: { home: number; away: number }
  afterExtraTime: boolean
  penalties: { home: number; away: number } | null
  winner: string | null
  scorers: Scorer[]
  venue: string
  city: string
  country: string
  lat: number
  lng: number
  attendance: number | null
  lineups: { home: string[]; away: string[] }
  difficulty: 1 | 2 | 3
  funFact: string
}

export type ImageSubject = 'stadium' | 'crowd' | 'trophy' | 'lineup' | 'action'

export type MatchImage = {
  id: string
  matchId: string
  file: string
  subject: ImageSubject
  sourceUrl: string
  author: string
  license: string
  licenseUrl?: string
  /** Shown on the reveal screen only (it may give the answer away). */
  caption?: string
}

export type RoundType =
  | 'map-year'
  | 'which-final'
  | 'name-stadium'
  | 'who-scored'
  | 'guess-score'
  | 'guess-number'
  | 'order-these'
  | 'lineup-reveal'

/** What the daily/practice picker produces: pure data, no UI. */
export type Question = {
  type: RoundType
  /** Primary match. For order-these, the first of `matchIds`. */
  matchId: string
  /** Extra matches (order-these uses 4 in total). */
  matchIds?: string[]
  imageId?: string
}

export type RoundResult = {
  score: number // 0-1000, accuracy only
  /** Speed bonus, 0-100, added on top of score (see lib/timing.ts). */
  bonus?: number
  answer: unknown
}

export type Position = 'GK' | 'DF' | 'MF' | 'FW'

export type Transfer = {
  id: string
  player: string
  position: Position
  from: string
  to: string
  year: number
  /** Reported fee in millions of euros (converted at the time's rate for other currencies). null = free transfer. */
  fee: number | null
  /** How the fee was reported, e.g. "£80m, a world record at the time". */
  feeNote: string
  fact: string
  difficulty: 1 | 2 | 3
}

export type TransferRoundType = 'transfer-fee' | 'transfer-club' | 'transfer-player' | 'transfer-face'

/** `options` holds club names (transfer-club) or transfer ids (transfer-player). */
export type TransferQuestion = {
  type: TransferRoundType
  transferId: string
  options?: string[]
}

export type PlayerImage = {
  player: string
  file: string
  sourceUrl: string
  author: string
  license: string
  licenseUrl?: string
}

export type LessonCard = { heading: string; text: string; /** Name of a player in player-images.json, shown as a portrait. */ player?: string }
export type LessonQuestion = { q: string; options: string[]; answer: number; explain: string }
export type Lesson = { id: string; title: string; emoji: string; summary: string; cards: LessonCard[]; quiz: LessonQuestion[] }
