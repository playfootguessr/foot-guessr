/**
 * A "room" is only a short code: it seeds the question picker, so everyone who types the same code
 * gets the same 5 questions on their own phone. Nothing is sent or stored, and phones never connect.
 */
export const ROOM_CODE_LENGTH = 5
/** No 0/O or 1/I/L: the code is read out loud or typed from another screen. */
export const ROOM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function newRoomCode(random: () => number = Math.random): string {
  return Array.from({ length: ROOM_CODE_LENGTH }, () => ROOM_ALPHABET[Math.floor(random() * ROOM_ALPHABET.length)]).join('')
}

/** What a player typed, tidied up. Null if it cannot be a room code. */
export function parseRoomCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '')
  return code.length === ROOM_CODE_LENGTH && [...code].every((c) => ROOM_ALPHABET.includes(c)) ? code : null
}

export const roomSeed = (code: string) => `room:${code}`
