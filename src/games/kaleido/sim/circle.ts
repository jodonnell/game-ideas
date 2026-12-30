/*
 * The circle on which the player and their reflections go. A place on it is a whole
 * number, clockwise from the top, so that all of them are always exactly somewhere.
 */

/** How many places there are on the circle. The player goes one in each step. */
export const TURN = 72

/** The same place, counted from 0 to just below `TURN`. */
export const placeAt = (place: number): number => ((place % TURN) + TURN) % TURN

/** How far from the middle the circle is, in units of the field. */
export const ORBIT = 140

/** How many places a sector has. Shapes are as wide as one, or several. */
export const SECTOR = 6

/** How far it is from one place to another, the short way round. */
export const distance = (from: number, to: number): number => {
  const way = placeAt(to - from)
  return Math.min(way, TURN - way)
}
