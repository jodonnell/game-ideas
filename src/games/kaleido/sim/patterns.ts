import { randomBelow } from "@/src/sim/random"
import { placeAt, SECTOR, TURN } from "./circle"
import { mirrorsAt } from "./mirrors"
import type { Shape } from "./shapes"
import { BAR_BEATS, stageAt, stageStart } from "./stages"

const SECTORS = TURN / SECTOR

/**
 * What arrives on the circle at once, in sectors clockwise from the first mirror.
 * So with three selves, the mirrors stand at 0 and 6, and at 3 and 9.
 */
type Row = Readonly<{
  beat: number
  blocked: readonly number[]
}>

/** It fills a bar, and leaves the last beat of it free. */
export type Pattern = Readonly<{ name: string; rows: readonly Row[] }>

const sectorAt = (sector: number) => (sector + SECTORS) % SECTORS

/** From one sector clockwise to another, with both. */
const arc = (from: number, to: number): readonly number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => sectorAt(from + i))

const allBut = (open: readonly number[]): readonly number[] =>
  arc(0, SECTORS - 1).filter((sector) => !open.includes(sector))

/** For the first bar with a reflection: both selves are in the same danger. */
const FIRST: readonly Pattern[] = [
  {
    name: "one end, then the other",
    rows: [
      { beat: 0, blocked: arc(-1, 1) },
      { beat: 2, blocked: arc(5, 7) },
    ],
  },
  {
    name: "both ends, then both sides",
    rows: [
      { beat: 0, blocked: [0, 6] },
      { beat: 2, blocked: [3, 9] },
    ],
  },
]
/** For the next ones, in which it may also be only one of the two. */
const GENTLE: readonly Pattern[] = [
  ...FIRST,
  {
    // Only one of the two would be hit
    name: "a side, then an end",
    rows: [
      { beat: 0, blocked: arc(2, 4) },
      { beat: 2, blocked: arc(-1, 1) },
    ],
  },
]
const GENTLE_BARS = 3

const FOR_TWO: readonly Pattern[] = [
  {
    // Onto the mirror, off it, and onto it again
    name: "fold",
    rows: [
      { beat: 0, blocked: arc(1, 5) },
      { beat: 1, blocked: [0, 6] },
      { beat: 2, blocked: arc(7, 11) },
    ],
  },
  {
    name: "wings",
    rows: [
      { beat: 0, blocked: allBut([1, 2, 10, 11]) },
      { beat: 1, blocked: allBut([2, 3, 9, 10]) },
      { beat: 2, blocked: allBut([3, 4, 8, 9]) },
    ],
  },
  {
    name: "seesaw",
    rows: [
      { beat: 0, blocked: arc(0, 3) },
      { beat: 2, blocked: arc(6, 9) },
    ],
  },
  {
    // Two at once, for who stands still in between, and then a long one
    name: "skip",
    rows: [
      { beat: 0, blocked: [0, 6] },
      { beat: 0.5, blocked: [3, 9] },
      { beat: 2, blocked: arc(1, 5) },
    ],
  },
  {
    // Apart, close together, and apart again
    name: "clap",
    rows: [
      { beat: 0, blocked: allBut([2, 3, 4, 8, 9, 10]) },
      { beat: 1, blocked: allBut([0, 1, 5, 6, 7, 11]) },
      { beat: 2, blocked: allBut([2, 3, 4, 8, 9, 10]) },
    ],
  },
]

/** For the first bar after a crack: all three are in the same danger. */
const FIRST_FOR_THREE: readonly Pattern[] = [
  {
    name: "ends, then sides",
    rows: [
      { beat: 0, blocked: [0, 6] },
      { beat: 2, blocked: [3, 9] },
    ],
  },
  {
    name: "sides, then ends",
    rows: [
      { beat: 0, blocked: [3, 9] },
      { beat: 2, blocked: [0, 6] },
    ],
  },
]

const FOR_THREE: readonly Pattern[] = [
  {
    name: "bells",
    rows: [
      { beat: 0, blocked: arc(-1, 1) },
      { beat: 1, blocked: arc(2, 4) },
      { beat: 2, blocked: arc(-1, 1) },
    ],
  },
  {
    // Onto one mirror, and then onto the other
    name: "quarters",
    rows: [
      { beat: 0, blocked: arc(1, 5) },
      { beat: 2, blocked: arc(-2, 2) },
    ],
  },
  {
    name: "corners",
    rows: [
      { beat: 0, blocked: allBut([1, 5, 7, 11]) },
      { beat: 1, blocked: allBut([2, 4, 8, 10]) },
      { beat: 2, blocked: allBut([1, 5, 7, 11]) },
    ],
  },
  {
    // Onto one mirror, and over to the other in two quick steps
    name: "gallop",
    rows: [
      { beat: 0, blocked: arc(-1, 1) },
      { beat: 1.5, blocked: arc(2, 4) },
      { beat: 2, blocked: [0, 6] },
    ],
  },
  {
    // Now it is the one side of each that is open, then the other
    name: "sway",
    rows: [
      { beat: 0, blocked: [0, 2, 3, 6, 8, 9] },
      { beat: 1, blocked: [0, 1, 3, 6, 7, 9] },
      { beat: 2, blocked: [0, 2, 3, 6, 8, 9] },
    ],
  },
]

/** Only the three selves fit through, and there is no way through for a fourth. */
const KEYS: readonly Pattern[] = [
  {
    // A step to the side on each beat, until two selves meet
    name: "walk",
    rows: [
      { beat: 0, blocked: allBut([1, 5, 11]) },
      { beat: 1, blocked: allBut([2, 4, 10]) },
      { beat: 2, blocked: allBut([3, 9]) },
    ],
  },
  {
    // To the other half, through a mirror
    name: "leap",
    rows: [
      { beat: 0, blocked: allBut([1, 5, 11]) },
      { beat: 2, blocked: allBut([4, 8, 10]) },
    ],
  },
]
const KEYS_FROM = 4

/** What can come in a bar of a stage. Its first bar is 1, after the empty one. */
export const patternsIn = (stage: number, bar: number): readonly Pattern[] => {
  if (stage === 1 && bar === 1) return FIRST
  if (stage === 1) return bar <= GENTLE_BARS ? GENTLE : FOR_TWO
  // The first time that there are three, it is so for two bars.
  if (bar === 1 || (stage === 2 && bar === 2)) return FIRST_FOR_THREE
  return stage < KEYS_FROM ? FOR_THREE : [...FOR_THREE, ...KEYS]
}

/** By how many sectors a pattern can come turned, with the mirrors where they are. */
export const TURNS = [0, SECTORS / 2]

type Coming = Readonly<{
  stage: number
  /** The step in which its bar begins. */
  starts: number
  turned: number
  /** Whether left and right are swapped. */
  isFlipped: boolean
}>

/** Neighbours come in together, as one shape with several stones. */
const together = (sectors: readonly number[]) =>
  sectors
    .filter((sector) => !sectors.includes(sectorAt(sector - 1)))
    .map((first) => {
      let stones = 1
      while (sectors.includes(sectorAt(first + stones))) stones += 1
      return { first, stones }
    })

export const shapesOf = (
  { rows }: Pattern,
  { stage, starts, turned, isFlipped }: Coming,
): readonly Shape[] => {
  const { beatSteps, speed } = stageAt(stage)
  const [mirror = 0] = mirrorsAt(stage)
  return rows.flatMap(({ beat, blocked }) =>
    together(
      blocked.map((sector) =>
        sectorAt((isFlipped ? SECTORS - sector : sector) + turned),
      ),
    ).map(({ first, stones }) => ({
      place: placeAt(mirror + (first + (stones - 1) / 2) * SECTOR),
      stones,
      arrives: starts + beat * beatSteps,
      speed,
    })),
  )
}

/**
 * All that comes in one stage, drawn at random. Its first bar is left empty, to get
 * used to the mirrors, and no pattern comes twice in a row.
 */
export const drawStage = (
  stage: number,
  drawn: number,
): Readonly<{ shapes: readonly Shape[]; random: number }> => {
  let random = drawn
  const draw = <T>(from: readonly T[]): T => {
    const next = randomBelow(random, from.length)
    random = next.random
    return from[next.value]
  }
  const shapes: Shape[] = []
  let last: Pattern | null = null
  for (let bar = 1; bar < stageAt(stage).bars; bar += 1) {
    const pattern = draw(patternsIn(stage, bar).filter((each) => each !== last))
    const starts =
      stageStart(stage) + bar * BAR_BEATS * stageAt(stage).beatSteps
    const turned = draw(TURNS)
    const isFlipped = draw([false, true])
    shapes.push(...shapesOf(pattern, { stage, starts, turned, isFlipped }))
    last = pattern
  }
  return { shapes, random }
}
