import { describe, expect, it } from "vitest"
import { placeAt, TURN } from "@/src/games/kaleido/sim/circle"
import { mirrorsAt } from "@/src/games/kaleido/sim/mirrors"
import {
  drawStage,
  patternsIn,
  shapesOf,
  TURNS,
} from "@/src/games/kaleido/sim/patterns"
import { isPast, type Shape } from "@/src/games/kaleido/sim/shapes"
import { BAR_BEATS, stageAt, stageStart } from "@/src/games/kaleido/sim/stages"
import { dangerIn, placesHit, placesWithAWay, withRoom } from "./wayThrough"

/**
 * Nothing comes in the very first. From the eighth on, only the mirrors turn, and the
 * patterns turn with them.
 */
const STAGES = [1, 2, 3, 4, 5, 6, 7]

const barsOf = (stage: number) =>
  Array.from({ length: stageAt(stage).bars - 1 }, (_, i) => i + 1)

/** Each pattern of a stage, each way it can come, in a bar that begins at step 0. */
const allIn = (stage: number, bars: readonly number[]) =>
  [...new Set(bars.flatMap((bar) => patternsIn(stage, bar)))].flatMap(
    (pattern) =>
      TURNS.flatMap((turned) =>
        [false, true].map((isFlipped) => ({
          name: `${pattern.name}, turned by ${turned}${isFlipped ? ", flipped" : ""}`,
          shapes: shapesOf(pattern, { stage, starts: 0, turned, isFlipped }),
        })),
      ),
  )

/** How many steps a player may be late or early in a stage, and still get through. */
const roomIn = (stage: number) => (stage < 4 ? 4 : 3)

const pastAt = (shapes: readonly Shape[]) => {
  let step = 0
  while (shapes.some((shape) => !isPast(shape, step))) step += 1
  return step
}

describe.each(STAGES)("the patterns of stage %i", (stage) => {
  const all = allIn(stage, barsOf(stage))
  const bar = BAR_BEATS * stageAt(stage).beatSteps
  // By then all that any of them has is past, so that the next one is alone.
  const to = Math.max(...all.map(({ shapes }) => pastAt(shapes)))
  const from = to - bar
  const patterns = all.map(({ name, shapes }) => ({
    name,
    before: dangerIn(shapes, stage, { from: from - bar, to: from }),
    danger: dangerIn(shapes, stage, { from, to }),
  }))

  it("each arrive in time with the beat, on it or halfway to the next", () => {
    const { beatSteps } = stageAt(stage)
    for (const { shapes } of all) {
      for (const { arrives } of shapes) {
        expect(Number.isInteger(arrives)).toBe(true)
        expect(arrives % (beatSteps / 2)).toBe(0)
      }
    }
  })

  it("each leave the circle before the next one gets there", () => {
    const early = patterns.filter(({ before }) => placesHit(before).length > 0)
    expect(early.map(({ name }) => name)).toEqual([])
  })

  // So any of them can follow any other, whichever way out of it was taken.
  it("each have a way through for all selves, from wherever the last one left them", () => {
    const stuck = patterns.filter(
      ({ danger }) => placesWithAWay(danger).length < TURN,
    )
    expect(stuck.map(({ name }) => name)).toEqual([])
  })

  it("each leave room to be a little late, and a place off", () => {
    const tight = patterns.filter(
      ({ danger }) =>
        placesWithAWay(withRoom(danger, roomIn(stage))).length < TURN,
    )
    expect(tight.map(({ name }) => name)).toEqual([])
  })

  it("each hit who only stands still, but for the first ones of a run", () => {
    const last = new Set(
      allIn(stage, barsOf(stage).slice(-1)).map(({ name }) => name),
    )
    const harmless = patterns.filter(
      ({ name, danger }) => last.has(name) && placesHit(danger).length < TURN,
    )
    expect(harmless.map(({ name }) => name)).toEqual([])
  })
})

it("begins each stage with a bar in which all selves are in the same danger", () => {
  for (const stage of STAGES) {
    for (const { name, shapes } of allIn(stage, [1])) {
      const seenIn = (mirror: number) =>
        shapes
          .map(
            ({ place, stones, arrives }) =>
              `${placeAt(2 * mirror - place)} ${stones} ${arrives}`,
          )
          .toSorted()
      const [first, second = first] = mirrorsAt(stage)
      const asItIs = shapes
        .map(({ place, stones, arrives }) => `${place} ${stones} ${arrives}`)
        .toSorted()
      expect(seenIn(first), `${name}, stage ${stage}`).toEqual(asItIs)
      expect(seenIn(second), `${name}, stage ${stage}`).toEqual(asItIs)
    }
  }
})

it("brings no pattern twice in a row", () => {
  const key = (shapes: readonly Shape[]) =>
    shapes
      .map((shape) => `${shape.place} ${shape.stones} ${shape.arrives}`)
      .toSorted()
      .join()
  const names = new Map(
    allIn(2, barsOf(2)).map(({ name, shapes }) => [key(shapes), name]),
  )
  const length = BAR_BEATS * stageAt(2).beatSteps
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { shapes } = drawStage(2, seed)
    const inOrder = barsOf(2).map((bar) => {
      const starts = stageStart(2) + bar * length
      const here = shapes
        .map((shape) => ({ ...shape, arrives: shape.arrives - starts }))
        .filter(({ arrives }) => arrives >= 0 && arrives < length)
      return names.get(key(here))?.split(",")[0]
    })
    expect(inOrder).not.toContain(undefined)
    inOrder.slice(1).forEach((name, i) => {
      expect(name).not.toBe(inOrder[i])
    })
  }
})
