import { type ComponentType, lazy } from 'react'
import type { RoundType } from '../types'
import GuessNumber from './GuessNumber'
import GuessScore from './GuessScore'
import LineupReveal from './LineupReveal'
import NameStadium from './NameStadium'
import OrderThese from './OrderThese'
import WhichFinal from './WhichFinal'
import WhoScored from './WhoScored'
import type { RoundProps } from './types'

/** Leaflet is only needed for the map round, so it loads on demand (see `preloadMap`). */
export const loadMapYear = () => import('./MapYear')
const MapYear = lazy(loadMapYear)

export const roundComponents: Record<RoundType, ComponentType<RoundProps>> = {
  'map-year': MapYear,
  'which-final': WhichFinal,
  'name-stadium': NameStadium,
  'who-scored': WhoScored,
  'guess-score': GuessScore,
  'guess-number': GuessNumber,
  'order-these': OrderThese,
  'lineup-reveal': LineupReveal,
}
