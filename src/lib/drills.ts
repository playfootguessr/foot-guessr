/** The three playable drills: names and blurbs only, so the Home card can show them without loading the drill rules. */
export type Drill = 'penalty' | 'freekick' | 'dribble'
export const DRILLS: { id: Drill; emoji: string; label: string; blurb: string }[] = [
  { id: 'penalty', emoji: '🎯', label: 'Penalties', blurb: 'Drag to aim, shoot when the power bar is in the green.' },
  { id: 'freekick', emoji: '🌀', label: 'Free kicks', blurb: 'Over the wall or curled around it.' },
  { id: 'dribble', emoji: '💥', label: 'Dodge the shots', blurb: 'Five shooters fire at you. Slide out of the red rings, jump the low ones.' },
]
