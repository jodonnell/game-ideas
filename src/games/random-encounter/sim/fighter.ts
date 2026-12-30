import { FIELD } from "@/src/sim/field"

export type Side = -1 | 1

/** Someone in a fight. Their place is between their feet. */
export type Fighter = Readonly<{
  x: number
  /** How far they are above the floor, upwards. */
  height: number
  /** How far they go in a step. */
  vx: number
  rise: number
  facing: Side
}>

/** How close to the walls anyone can get. */
const WALL = 40
const GRAVITY = 0.8

/** Goes on for a step the way they were going, and falls if they are in the air. */
export const moveOn = (fighter: Fighter): Fighter => {
  const x = Math.max(WALL, Math.min(FIELD.width - WALL, fighter.x + fighter.vx))
  const height = Math.max(0, fighter.height + fighter.rise)
  const rise = height === 0 ? 0 : fighter.rise - GRAVITY
  return { ...fighter, x, height, rise }
}
