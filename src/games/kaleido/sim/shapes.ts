import { distance, ORBIT, SECTOR } from "./circle"

/** A row of cut stones that comes in from the edge, with their points to the middle. */
export type Shape = Readonly<{
  /** The place its middle comes in at. */
  place: number
  /** How many stones it has. Each is a sector wide. */
  stones: number
  /** The step in which its points reach the circle. */
  arrives: number
  /** How far it comes in a step. */
  speed: number
}>

/** How far a stone is cut in at its sides, before and behind. */
export const CUT = 11
/** How long a stone is, from point to point. */
export const DEPTH = 24
/** How far a self reaches in and out. It is a little less than it looks. */
const REACH = 8

/** How far a shape's points are from the middle. */
export const pointsAt = ({ arrives, speed }: Shape, step: number): number =>
  ORBIT + (arrives - step) * speed

/** How far within its two ends a place is. Outside of them it is less than 0. */
const within = ({ place, stones }: Shape, self: number) =>
  (stones * SECTOR) / 2 - distance(place, self)

/** Whether it hits who stays at a place, once it arrives. */
export const covers = (shape: Shape, place: number): boolean =>
  within(shape, place) >= 0

/** Whether a shape hits a self at a place. */
export const hits = (shape: Shape, place: number, step: number): boolean => {
  if (!covers(shape, place)) return false
  // From the middle of the nearest stone, from 0 to 1
  const inStone = within(shape, place) % SECTOR
  const fromPoint = Math.abs(inStone - SECTOR / 2) / (SECTOR / 2)
  const cut = fromPoint * CUT
  const points = pointsAt(shape, step)
  return points + cut < ORBIT + REACH && points + DEPTH - cut > ORBIT - REACH
}

/** Whether it is too far in to hit anyone any more. */
export const isPast = (shape: Shape, step: number): boolean =>
  pointsAt(shape, step) + DEPTH <= ORBIT - REACH
