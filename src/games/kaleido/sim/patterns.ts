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

/** For the first two bars of a run. */
const GENTLE: readonly Pattern[] = [
  {
    name: "one side, then the other",
    rows: [
      { beat: 0, blocked: arc(-2, 2) },
      { beat: 2, blocked: arc(4, 8) },
    ],
  },
  {
    name: "from two sides",
    rows: [
      { beat: 0, blocked: [...arc(0, 1), ...arc(6, 7)] },
      { beat: 2, blocked: [...arc(3, 4), ...arc(9, 10)] },
    ],
  },
  {
    name: "a closing side",
    rows: [
      { beat: 0, blocked: arc(-1, 1) },
      { beat: 1, blocked: arc(1, 3) },
      { beat: 2, blocked: arc(3, 5) },
    ],
  },
]
const GENTLE_BARS = 2

const FOR_ONE: readonly Pattern[] = [
  {
    name: "crescents",
    rows: [
      { beat: 0, blocked: arc(-3, 3) },
      { beat: 2, blocked: arc(3, 9) },
    ],
  },
  {
    name: "stairs",
    rows: [
      { beat: 0, blocked: allBut([0, 1, 2]) },
      { beat: 1, blocked: allBut([2, 3, 4]) },
      { beat: 2, blocked: allBut([4, 5, 6]) },
    ],
  },
  {
    name: "wheel",
    rows: [
      { beat: 0, blocked: [0, 3, 6, 9] },
      { beat: 1, blocked: [1, 4, 7, 10] },
      { beat: 2, blocked: [2, 5, 8, 11] },
    ],
  },
  {
    name: "doors",
    rows: [
      { beat: 0, blocked: [...arc(-2, 1), ...arc(4, 7)] },
      { beat: 2, blocked: [...arc(1, 4), ...arc(7, 10)] },
    ],
  },
]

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
    // Apart, close together, and apart again
    name: "clap",
    rows: [
      { beat: 0, blocked: allBut([2, 3, 4, 8, 9, 10]) },
      { beat: 1, blocked: allBut([0, 1, 5, 6, 7, 11]) },
      { beat: 2, blocked: allBut([2, 3, 4, 8, 9, 10]) },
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
  if (stage === 0) return bar <= GENTLE_BARS ? GENTLE : FOR_ONE
  if (stage === 1) return FOR_TWO
  return stage < KEYS_FROM ? FOR_THREE : [...FOR_THREE, ...KEYS]
}

/**
 * By how many sectors a pattern can come turned. With a mirror, only as far as it
 * leaves the mirrors where they are.
 */
export const turnsIn = (stage: number): readonly number[] =>
  stage === 0 ? arc(0, SECTORS - 1) : [0, SECTORS / 2]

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
    const turned = draw(turnsIn(stage))
    const isFlipped = draw([false, true])
    shapes.push(...shapesOf(pattern, { stage, starts, turned, isFlipped }))
    last = pattern
  }
  return { shapes, random }
}
