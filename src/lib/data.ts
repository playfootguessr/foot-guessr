import imagesJson from '../data/images.json'
import matchesJson from '../data/matches.json'
import playerImagesJson from '../data/player-images.json'
import transfersJson from '../data/transfers.json'
import type { Match, MatchImage, PlayerImage, Transfer } from '../types'

export const matches = matchesJson as Match[]
export const images = imagesJson as MatchImage[]

const matchById = new Map(matches.map((m) => [m.id, m]))
const imageById = new Map(images.map((i) => [i.id, i]))

export const getMatch = (id: string): Match => {
  const m = matchById.get(id)
  if (!m) throw new Error(`Unknown match: ${id}`)
  return m
}
export const getImage = (id: string): MatchImage | undefined => imageById.get(id)

export const transfers = transfersJson as Transfer[]
const transferById = new Map(transfers.map((t) => [t.id, t]))
export const getTransfer = (id: string): Transfer => {
  const t = transferById.get(id)
  if (!t) throw new Error(`Unknown transfer: ${id}`)
  return t
}

const playerImageByName = new Map((playerImagesJson as PlayerImage[]).map((p) => [p.player, p]))
export const playerImages = [...playerImageByName.values()]
export const getPlayerImage = (player: string): PlayerImage | undefined => playerImageByName.get(player)
