import { describe, expect, it } from "vitest"
import { BLUE, RED, YELLOW } from "@/src/games/colour-works/sim/colour"
import {
  belt,
  BELT_STEPS,
  crossing,
  EMPTY,
  flow,
  GAP,
  pump,
  PUMP_STEPS,
  type Factory,
  type Thing,
} from "@/src/games/colour-works/sim/factory"
import {
  CELLS,
  isLand,
  neighbour,
  SIDES,
  type Side,
} from "@/src/games/colour-works/sim/ground"

/** A cell further along a way, which must not lead off the ground. */
const along = (cell: number, ...way: readonly Side[]) =>
  way.reduce((from, side) => {
    const next = neighbour(from, side)
    if (next === null) throw new RangeError("There is no ground there")
    return next
  }, cell)

const hasLandAround = (cell: number) =>
  SIDES.every((side) => {
    const next = neighbour(cell, side)
    const afterNext = next === null ? null : neighbour(next, side)
    return [next, afterNext].every((each) => each !== null && isLand(each))
  })
const MIDDLE = Array.from({ length: CELLS }, (_, cell) => cell).findIndex(
  hasLandAround,
)

const build = (
  ...placed: readonly (readonly [cell: number, thing: Thing])[]
): Factory => {
  const things = [...EMPTY.things]
  for (const [cell, thing] of placed) things[cell] = thing
  return { ...EMPTY, things }
}

const run = (factory: Factory, steps: number) => {
  let now = factory
  for (let i = 0; i < steps; i += 1) now = flow(now)
  return now
}

const blobsAt = ({ things }: Factory, cell: number) => {
  const thing = things[cell]
  return thing?.kind === "belt" ? thing.lanes.flatMap(({ blobs }) => blobs) : []
}
const coloursAt = (factory: Factory, cell: number) =>
  blobsAt(factory, cell).map(({ colour }) => colour)

/** Long enough for all to be full that will ever be. */
const LONG = 20 * PUMP_STEPS

describe("a pump", () => {
  const line = build(
    [MIDDLE, pump(BLUE, "right")],
    [along(MIDDLE, "right"), belt("right")],
    [along(MIDDLE, "left"), belt("left")],
  )

  it("puts out its paint on the side it faces, and on no other", () => {
    const later = run(line, PUMP_STEPS)
    expect(coloursAt(later, along(MIDDLE, "right"))).toContain(BLUE)
    expect(coloursAt(later, along(MIDDLE, "left"))).toEqual([])
  })

  it("puts out blobs at a steady pace", () => {
    const arrivals: number[] = []
    let now = line
    for (let step = 0; step < 3 * PUMP_STEPS; step += 1) {
      now = flow(now)
      const fresh = blobsAt(now, along(MIDDLE, "right")).at(-1)
      if (fresh?.at === 0 && fresh.isMoving) arrivals.push(step)
    }
    expect(arrivals.length).toBeGreaterThan(1)
    expect(arrivals[1] - arrivals[0]).toBe(PUMP_STEPS)
  })
})

describe("a belt", () => {
  const next = along(MIDDLE, "right")

  it("carries a blob over a cell in its time, and hands it on", () => {
    const line = build(
      [MIDDLE, pump(RED, "right")],
      [next, belt("right")],
      [along(next, "right"), belt("down")],
    )
    const onFirst = flow(line)
    expect(coloursAt(onFirst, next)).toEqual([RED])
    const onSecond = run(onFirst, BELT_STEPS)
    expect(coloursAt(onSecond, next)).toEqual([])
    expect(coloursAt(onSecond, along(next, "right"))).toEqual([RED])
  })

  it("backs up from its end, with room between the blobs", () => {
    const line = build(
      [MIDDLE, pump(RED, "right")],
      [next, belt("right")],
      [along(next, "right"), belt("right")],
    )
    const full = run(line, LONG)
    const ats = [
      ...blobsAt(full, along(next, "right")).map(({ at }) => at + BELT_STEPS),
      ...blobsAt(full, next).map(({ at }) => at),
    ]
    expect(ats[0]).toBe(2 * BELT_STEPS)
    ats.slice(1).forEach((at, i) => expect(ats[i] - at).toBe(GAP))
    expect(run(full, LONG)).toEqual(full)
    expect(blobsAt(full, next).every(({ isMoving }) => !isMoving)).toBe(true)
  })

  it("goes on when there is room again", () => {
    const line = build(
      [MIDDLE, pump(RED, "right")],
      [next, belt("right")],
      [along(next, "right"), belt("right")],
    )
    const full = run(line, LONG)
    const things = [...full.things]
    things[along(next, "right", "right")] = belt("right")
    const longer = flow({ ...full, things })
    expect(coloursAt(longer, along(next, "right", "right"))).toEqual([RED])
  })

  it("takes from both sides in turn when they join", () => {
    const joined = build(
      [along(MIDDLE, "up"), pump(RED, "down")],
      [along(MIDDLE, "down"), pump(BLUE, "up")],
      [MIDDLE, belt("right")],
      [next, belt("right")],
    )
    const full = run(joined, LONG)
    const colours = [...coloursAt(full, next), ...coloursAt(full, MIDDLE)]
    expect(colours.length).toBeGreaterThan(2)
    colours
      .slice(1)
      .forEach((colour, i) => expect(colour).not.toEqual(colours[i]))
  })

  it("takes nothing from one that comes towards it", () => {
    const against = build(
      [along(MIDDLE, "left"), pump(RED, "right")],
      [MIDDLE, belt("right")],
      [next, belt("left")],
    )
    expect(coloursAt(run(against, LONG), next)).toEqual([])
  })
})

describe("belts that cross", () => {
  it("carry their paint past each other", () => {
    const factory = run(
      build(
        [along(MIDDLE, "left"), pump(RED, "right")],
        [along(MIDDLE, "up"), pump(BLUE, "down")],
        [MIDDLE, crossing("right", "down")],
        [along(MIDDLE, "right"), belt("right")],
        [along(MIDDLE, "down"), belt("down")],
      ),
      LONG,
    )
    expect(new Set(coloursAt(factory, along(MIDDLE, "right")))).toEqual(
      new Set([RED]),
    )
    expect(new Set(coloursAt(factory, along(MIDDLE, "down")))).toEqual(
      new Set([BLUE]),
    )
  })

  it("don't hold each other up", () => {
    const factory = run(
      build(
        [along(MIDDLE, "left"), pump(YELLOW, "right")],
        [along(MIDDLE, "up"), pump(BLUE, "down")],
        // Nothing takes the yellow.
        [MIDDLE, crossing("right", "down")],
        [along(MIDDLE, "down"), belt("down")],
      ),
      LONG,
    )
    expect(coloursAt(factory, along(MIDDLE, "down"))).toContain(BLUE)
  })
})
