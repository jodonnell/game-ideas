import { distance, ORBIT, SECTOR } from "./circle"

/** A row of teeth that comes in from the edge, with its points to the middle. */
export type Shape = Readonly<{
  /** The place its middle comes in at. */
  place: number
  /** How many sectors wide it is. */
  teeth: number
  /** The step in which its points reach the circle. */
  arrives: number
  /** How far it comes in a step. */
  speed: number
  /** For how many steps more than a short one it is on the circle. */
  lasts: number
}>

/** How far a tooth is cut in at its sides. */
export const CUT = 16
/** How long a short shape is from its points to its back. */
export const DEPTH = 34
/** How far a self reaches in and out. It is a little less than it looks. */
const REACH = 8

/** How far a shape's points are from the middle. */
export const pointsAt = ({ arrives, speed }: Shape, step: number): number =>
  ORBIT + (arrives - step) * speed

/** How far its back is behind its points. */
export const depthOf = ({ lasts, speed }: Shape): number =>
  DEPTH + lasts * speed

/** Whether a shape hits a self at a place. */
export const hits = (shape: Shape, place: number, step: number): boolean => {
  const half = (shape.teeth * SECTOR) / 2
  const aside = distance(shape.place, place)
  if (aside > half) return false
  // From the middle of the nearest tooth, from 0 to 1
  const inTooth = (half - aside) % SECTOR
  const fromPoint = Math.abs(inTooth - SECTOR / 2) / (SECTOR / 2)
  const points = pointsAt(shape, step)
  return (
    points + fromPoint * CUT < ORBIT + REACH &&
    points + depthOf(shape) > ORBIT - REACH
  )
}

/** Whether it is too far in to hit anyone any more. */
export const isPast = (shape: Shape, step: number): boolean =>
  pointsAt(shape, step) + depthOf(shape) <= ORBIT - REACH
