import { CUT, DEPTH } from "./sim/shapes"

/** How a stone comes in from the rim. */
export type Way =
  | "straight"
  /** Round and in, all the same way */
  | "swirls"
  /** Round and in, one way on one beat and the other way on the next */
  | "sways"
  /** A leap on each beat */
  | "leaps"
  /** Close together first, and then opening like a hand */
  | "opens"

/** How the stones of a stage are cut. Danger always has the same colours. */
export type Cut = Readonly<{
  /**
   * Its points from left to right: where its front and its back are there, from 0, the
   * end that comes first, to 1.
   */
  front: readonly number[]
  back: readonly number[]
  /** How many times as long as on the circle it is, far out. */
  long: number
  way: Way
}>

const SIDE = CUT / DEPTH
/** What hits: a stone that is cut in at its sides. */
const HITS = { front: [SIDE, 0, SIDE], back: [1 - SIDE, 1, 1 - SIDE] }

const CUTS: readonly Cut[] = [
  { ...HITS, long: 1, way: "straight" },
  // Fangs
  {
    front: [0.8, 0.62, 0, 0.62, 0.8],
    back: [1, 0.92, 0.86, 0.92, 1],
    long: 1.9,
    way: "swirls",
  },
  // Bows, with their horns first
  {
    front: [0, 0.4, 0.55, 0.4, 0],
    back: [0.35, 0.85, 1, 0.85, 0.35],
    long: 1.5,
    way: "leaps",
  },
  // The teeth of a saw
  {
    front: [0.75, 0.38, 0],
    back: [1, 0.85, 0.7],
    long: 1.7,
    way: "sways",
  },
  // Two small ones, side by side
  {
    front: [0.5, 0, 0.5, 0, 0.5],
    back: [0.56, 1, 0.56, 1, 0.56],
    long: 1.4,
    way: "opens",
  },
]

/** The cut of a stage. The first one has no stones. */
export const cutAt = (stage: number): Cut =>
  CUTS[Math.max(0, stage - 1) % CUTS.length]

/** In this stage the circle is a mirror as well: all comes out of the middle. */
export const INSIDE_OUT = 4
/** From this one on there is no more glass, and rows on odd beats come out of the middle. */
export const BEYOND = 6

/** Whether the row that arrives at a beat comes out of the middle, not from the rim. */
export const isFromWithin = (stage: number, beat: number): boolean =>
  stage === INSIDE_OUT || (stage >= BEYOND && Math.floor(beat) % 2 === 1)

/** Where the edge of what hits is, at a part of the way from left to right. */
const edgeAt = ([side, middle]: readonly number[], part: number) =>
  side + (middle - side) * (1 - Math.abs(part * 2 - 1))

/** How a stone looks on its way from its own cut to just what hits, at 1. */
export const cutOnTheWay = ({ front, back }: Cut, part: number) => {
  const mixed = (own: readonly number[], hits: readonly number[]) =>
    own.map((each, i) => {
      const there = edgeAt(hits, i / (own.length - 1))
      return each + (there - each) * part
    })
  return { front: mixed(front, HITS.front), back: mixed(back, HITS.back) }
}
