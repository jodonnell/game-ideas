import { describe, expect, it } from "vitest"
import { blobsAt } from "./hands"
import {
  blend,
  BLUE,
  RED,
  YELLOW,
  type Colour,
} from "@/src/games/colour-works/sim/colour"
import {
  belt,
  BELT_STEPS,
  EMPTY,
  flow,
  forked,
  GAP,
  isPainted,
  isTaken,
  mixer,
  pump,
  PUMP_STEPS,
  reached,
  type Belt,
  type Blob,
  type Factory,
  type Thing,
} from "@/src/games/colour-works/sim/factory"
import {
  CELLS,
  inletOf,
  isLand,
  neighbour,
  SIDES,
  type Side,
} from "@/src/games/colour-works/sim/ground"
import { PARTS } from "@/src/games/colour-works/sim/picture"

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

type Placed = readonly [cell: number, thing: Thing]
const build = (...placed: readonly Placed[]): Factory => {
  const things = [...EMPTY.things]
  for (const [cell, thing] of placed) things[cell] = thing
  return { ...EMPTY, things }
}

const run = (factory: Factory, steps: number) => {
  let now = factory
  for (let i = 0; i < steps; i += 1) now = flow(now)
  return now
}

const coloursAt = (factory: Factory, cell: number) =>
  blobsAt(factory, cell).map(({ colour }) => colour)

/** A belt that goes straight over another. */
const crossing = (under: Side, over: Side): Belt => ({
  kind: "belt",
  lanes: [
    { to: under, fork: null, blobs: [] },
    { to: over, fork: null, blobs: [] },
  ],
})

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

  it("takes from three sides in turn when they join", () => {
    const joined = build(
      [along(MIDDLE, "up", "up"), pump(RED, "down")],
      [along(MIDDLE, "up"), belt("down")],
      [along(MIDDLE, "down", "down"), pump(BLUE, "up")],
      [along(MIDDLE, "down"), belt("up")],
      [along(MIDDLE, "left", "left"), pump(YELLOW, "right")],
      [along(MIDDLE, "left"), belt("right")],
      [MIDDLE, belt("right")],
      [next, belt("right")],
    )
    // All wait in full belts, until there is a way on.
    let now = run(joined, LONG)
    const end = along(next, "right")
    now = { ...now, things: now.things.with(end, belt("right")) }
    now = run(now, LONG)
    const colours = [end, next, MIDDLE].flatMap((cell) => coloursAt(now, cell))
    for (const colour of [RED, YELLOW, BLUE]) {
      expect(colours.slice(-3)).toContainEqual(colour)
    }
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

describe("what takes the paint of a cell beside it", () => {
  const next = along(MIDDLE, "right")
  const takes = (beside: Thing) =>
    isTaken(build([next, beside]).things, MIDDLE, "right")

  it("is a belt or a mixer, unless it comes towards it", () => {
    expect(isTaken(EMPTY.things, MIDDLE, "right")).toBe(false)
    expect(takes(belt("right"))).toBe(true)
    expect(takes(belt("up"))).toBe(true)
    expect(takes(belt("left"))).toBe(false)
    expect(takes(crossing("up", "right"))).toBe(true)
    expect(takes(crossing("up", "left"))).toBe(false)
    expect(takes(mixer("up"))).toBe(true)
    expect(takes(mixer("left"))).toBe(false)
    expect(takes(pump(RED, "up"))).toBe(false)
  })

  it("is an inlet", () => {
    const beside = along(inletOf(0), "left")
    expect(isTaken(EMPTY.things, beside, "right")).toBe(true)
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

describe("a belt that splits", () => {
  const next = along(MIDDLE, "right")
  const ahead = along(next, "right")
  const aside = along(next, "down")
  const split = (...placed: readonly Placed[]) =>
    build(
      [MIDDLE, pump(RED, "right")],
      [next, forked(belt("right"), "down")],
      ...placed,
    )
  /** What came to the end of two belts that go on for ever, one a branch. */
  const counted = (factory: Factory, steps: number) => {
    let now = factory
    const counts = { ahead: 0, aside: 0 }
    for (let i = 0; i < steps; i += 1) {
      now = flow(now)
      const things = [...now.things]
      for (const [name, cell, to] of [
        ["ahead", ahead, "right"],
        ["aside", aside, "down"],
      ] as const) {
        if (blobsAt(now, cell).length === 0) continue
        counts[name] += 1
        things[cell] = belt(to)
      }
      now = { ...now, things }
    }
    return counts
  }
  const open = split([ahead, belt("right")], [aside, belt("down")])

  it("sends every other blob each way", () => {
    const counts = counted(open, LONG)
    expect(counts.ahead).toBeGreaterThan(5)
    expect(Math.abs(counts.ahead - counts.aside)).toBeLessThan(2)
  })

  it("sends all of them one way while the other is full or missing", () => {
    const { ahead: all } = counted(split([ahead, belt("right")]), LONG)
    expect(all).toBeGreaterThan(LONG / PUMP_STEPS - 4)
    // The branch ends on the ground, and backs up.
    const things = [...open.things]
    const full = run(open, LONG)
    things[aside] = full.things[aside]
    let now: Factory = { ...open, things }
    let passed = 0
    for (let i = 0; i < LONG; i += 1) {
      now = flow(now)
      if (blobsAt(now, ahead).length === 0) continue
      passed += 1
      now = { ...now, things: now.things.with(ahead, belt("right")) }
    }
    expect(passed).toBeGreaterThan(LONG / PUMP_STEPS - 4)
  })

  it("lets paint by that can't get to the middle", () => {
    // One blob that goes ahead is stuck just past it, behind another.
    const past = Math.ceil(BELT_STEPS / 2)
    const blob = { colour: RED, from: "left", isMoving: false } as const
    const jam = (...blobs: readonly Blob[]): Belt => ({
      kind: "belt",
      lanes: [{ to: "right", fork: null, blobs }],
    })
    const jammed = split(
      [next, forked(jam({ ...blob, to: "right", at: past }), "down")],
      [ahead, jam({ ...blob, to: "right", at: 0 })],
      [aside, belt("down")],
    )
    // What is ahead stays where it is.
    let now = jammed
    for (let i = 0; i < LONG; i += 1) {
      now = flow(now)
      now = { ...now, things: now.things.with(ahead, jammed.things[ahead]) }
    }
    expect(blobsAt(now, aside).length).toBeGreaterThan(0)
  })

  it("is full in the end, and loses nothing when it goes on", () => {
    const full = run(open, LONG)
    expect(run(full, LONG)).toEqual(full)
    const freed = {
      ...full,
      things: full.things.with(aside, belt("down")),
    }
    expect(blobsAt(run(freed, BELT_STEPS), aside).length).toBeGreaterThan(0)
  })

  it("brings paint to both", () => {
    const lanes = reached(open.things)
    for (const cell of [ahead, aside]) {
      const thing = open.things[cell]
      expect(thing?.kind === "belt" && lanes.has(thing.lanes[0])).toBe(true)
    }
  })
})

describe("a mixer with two exits", () => {
  it("sends what it mixes to each in turn", () => {
    const right = along(MIDDLE, "right")
    const down = along(MIDDLE, "down")
    let now = build(
      [along(MIDDLE, "up"), pump(BLUE, "down")],
      [along(MIDDLE, "left"), pump(YELLOW, "right")],
      [MIDDLE, forked(mixer("right"), "down")],
      [right, belt("right")],
      [down, belt("down")],
    )
    const counts = new Map([right, down].map((cell) => [cell, 0]))
    for (let i = 0; i < LONG; i += 1) {
      now = flow(now)
      for (const cell of [right, down]) {
        if (blobsAt(now, cell).length === 0) continue
        counts.set(cell, (counts.get(cell) ?? 0) + 1)
        const way = cell === right ? "right" : "down"
        now = { ...now, things: now.things.with(cell, belt(way)) }
      }
    }
    const [first, second] = [...counts.values()]
    expect(first).toBeGreaterThan(5)
    expect(Math.abs(first - second)).toBeLessThan(2)
  })
})

describe("the belts that paint can reach", () => {
  const next = along(MIDDLE, "right")
  const reaches = (factory: Factory, cell: number) => {
    const thing = factory.things[cell]
    const lanes = thing?.kind === "belt" ? thing.lanes : []
    return lanes.map((lane) => reached(factory.things).has(lane))
  }

  it("are those that lead on from a pump", () => {
    const wet = build([MIDDLE, pump(RED, "right")], [next, belt("right")])
    expect(reaches(wet, next)).toEqual([true])
    const dry = build([MIDDLE, belt("right")], [next, belt("right")])
    expect(reaches(dry, next)).toEqual([false])
  })

  it("are told apart where they cross", () => {
    const factory = build(
      [along(MIDDLE, "left"), pump(RED, "right")],
      [MIDDLE, crossing("right", "down")],
    )
    expect(reaches(factory, MIDDLE)).toEqual([true, false])
  })

  it("don't go on after a mixer before all its sides get paint", () => {
    const two = [
      [along(MIDDLE, "up"), pump(BLUE, "down")],
      [along(MIDDLE, "down"), pump(YELLOW, "up")],
      [along(MIDDLE, "left"), belt("right")],
      [MIDDLE, mixer("right")],
      [next, belt("right")],
    ] as const
    expect(reaches(build(...two), next)).toEqual([false])
    const all = build(...two, [along(MIDDLE, "left"), pump(RED, "right")])
    expect(reaches(all, next)).toEqual([true])
  })

  it("end where belts lead round in a ring", () => {
    const ring = build(
      [MIDDLE, belt("right")],
      [next, belt("down")],
      [along(next, "down"), belt("left")],
      [along(MIDDLE, "down"), belt("up")],
    )
    expect(reaches(ring, MIDDLE)).toEqual([false])
  })
})

describe("a mixer", () => {
  const out = along(MIDDLE, "right")
  /** A mixer in the middle that is fed by pumps, and what comes out of it. */
  const mixed = (feeds: Partial<Record<Side, Colour>>) => {
    const pumps = SIDES.flatMap((side) => {
      const colour = feeds[side]
      const facing = SIDES[(SIDES.indexOf(side) + 2) % SIDES.length]
      return colour
        ? [[along(MIDDLE, side), pump(colour, facing)] as const]
        : []
    })
    return coloursAt(
      run(
        build([MIDDLE, mixer("right")], [out, belt("right")], ...pumps),
        LONG,
      ),
      out,
    )
  }

  it("blends one blob from each side that feeds it", () => {
    const green = blend([BLUE, YELLOW])
    const colours = mixed({ up: BLUE, down: YELLOW })
    expect(colours).toContainEqual(green)
    expect(new Set(colours.map((colour) => colour.blue))).toEqual(
      new Set([green.blue]),
    )
  })

  it("counts a paint twice that comes from two sides", () => {
    expect(mixed({ up: YELLOW, left: YELLOW, down: BLUE })).toContainEqual(
      blend([YELLOW, YELLOW, BLUE]),
    )
  })

  it("waits for a second side, as one paint makes no mix", () => {
    expect(mixed({ left: BLUE })).toEqual([])
  })

  it("waits for a side whose belt is still empty", () => {
    const factory = build(
      [along(MIDDLE, "up"), pump(BLUE, "down")],
      [along(MIDDLE, "down"), pump(YELLOW, "up")],
      [along(MIDDLE, "left"), belt("right")],
      [MIDDLE, mixer("right")],
      [out, belt("right")],
    )
    expect(coloursAt(run(factory, LONG), out)).toEqual([])
  })

  it("mixes anew when other paint comes, as long as it leads nowhere", () => {
    const [up, left, down] = (["up", "left", "down"] as const).map((side) =>
      along(MIDDLE, side),
    )
    const green = run(
      build(
        [up, pump(BLUE, "down")],
        [left, pump(YELLOW, "right")],
        [MIDDLE, mixer("right")],
      ),
      LONG,
    )
    const held = (factory: Factory) => {
      const thing = factory.things[MIDDLE]
      return thing?.kind === "mixer" ? thing.colour : null
    }
    expect(held(green)).toEqual(blend([BLUE, YELLOW]))
    const things = green.things.with(down, pump(RED, "up"))
    const brown = run({ ...green, things }, LONG)
    expect(held(brown)).toEqual(blend([BLUE, YELLOW, RED]))
    // The same again would only waste paint.
    expect(flow(brown).things[MIDDLE]).toEqual(brown.things[MIDDLE])
  })

  it("mixes what comes from two belts that split right before it", () => {
    const [up, left] = [along(MIDDLE, "up"), along(MIDDLE, "left")]
    const now = run(
      build(
        [along(up, "up"), pump(BLUE, "down")],
        [up, forked(belt("down"), "right")],
        [along(up, "right"), belt("right")],
        [along(left, "left"), pump(YELLOW, "right")],
        [left, forked(belt("right"), "down")],
        [along(left, "down"), belt("down")],
        [MIDDLE, mixer("right")],
        [out, belt("right")],
      ),
      LONG,
    )
    expect(coloursAt(now, out)).toContainEqual(blend([BLUE, YELLOW]))
  })

  it("feeds another mixer", () => {
    const factory = build(
      [along(MIDDLE, "up"), pump(BLUE, "down")],
      [along(MIDDLE, "left"), pump(YELLOW, "right")],
      [MIDDLE, mixer("down")],
      [along(MIDDLE, "down", "left"), pump(RED, "right")],
      [along(MIDDLE, "down"), mixer("right")],
      [along(MIDDLE, "down", "right"), belt("right")],
    )
    expect(
      coloursAt(run(factory, LONG), along(MIDDLE, "down", "right")),
    ).toContainEqual(blend([RED, blend([BLUE, YELLOW])]))
  })

  it("keeps up with the pumps that feed it", () => {
    const leaves = inletOf(1)
    const middle = along(leaves, "left")
    const mixing = build(
      [along(middle, "up"), pump(BLUE, "down")],
      [along(middle, "down"), pump(YELLOW, "up")],
      [middle, mixer("right")],
    )
    const straight = build([middle, pump(PARTS[1].wants, "right")])
    const filled = (factory: Factory, pumps: number) =>
      run(factory, pumps * PUMP_STEPS).parts[1].filled
    // It may begin a little later, but doesn't fall behind.
    expect(filled(mixing, 10)).toBeGreaterThanOrEqual(filled(straight, 8))
  })
})

describe("a part of the picture", () => {
  /** The first part, with a pump right at its inlet. */
  const fed = (colour: Colour) =>
    build([along(inletOf(0), "left"), pump(colour, "right")])
  const right = PARTS[0].wants
  const wrong = blend([RED, YELLOW])
  const withPump = (factory: Factory, colour: Colour): Factory => ({
    ...factory,
    things: fed(colour).things,
  })

  it("fills with blobs of the colour it wants", () => {
    const { parts } = run(fed(right), 3 * PUMP_STEPS)
    expect(parts[0]).toMatchObject({ filled: 3, wrong: null })
    expect(parts[1]).toEqual(EMPTY.parts[1])
  })

  it("is set back and muddied by a wrong colour", () => {
    const some = run(fed(right), 3 * PUMP_STEPS)
    const { parts } = flow(withPump(some, wrong))
    expect(parts[0]).toMatchObject({ filled: 2, wrong })
  })

  it("has the very colour that was mixed for it, not the one it wants", () => {
    const near = blend([...Array<Colour>(19).fill(right), wrong])
    expect(run(fed(near), 3 * PUMP_STEPS).parts[0].paint).toEqual(near)
    // Of two that are right, it is what lies between them.
    const { paint } = flow(withPump(flow(fed(near)), right)).parts[0]
    expect(paint).toEqual(blend([near, right]))
  })

  it("keeps its colour when a wrong one comes", () => {
    const some = run(fed(right), 3 * PUMP_STEPS)
    expect(flow(withPump(some, wrong)).parts[0].paint).toEqual(right)
  })

  it("is never less than empty", () => {
    expect(run(fed(wrong), 3 * PUMP_STEPS).parts[0].filled).toBe(0)
  })

  it("is cleaned by the right colour", () => {
    const muddy = flow(fed(wrong))
    expect(flow(withPump(muddy, right)).parts[0].wrong).toBeNull()
  })

  it("takes no more once it is painted, so that nothing spoils it", () => {
    const painted = run(fed(right), (PARTS[0].amount + 1) * PUMP_STEPS)
    expect(painted.parts[0].filled).toBe(PARTS[0].amount)
    expect(isPainted(painted, 0)).toBe(true)
    expect(isPainted(painted, 1)).toBe(false)
    expect(run(withPump(painted, wrong), LONG).parts).toEqual(painted.parts)
  })

  it("lets all paint run on once the whole picture is painted", () => {
    const parts = PARTS.map(({ amount, wants }) => ({
      filled: amount,
      wrong: null,
      paint: wants,
    }))
    const over = run({ ...fed(wrong), parts }, LONG)
    expect(over.parts).toEqual(parts)
    // The pump goes on working, so it isn't always ready.
    const waits = [over, flow(over), flow(flow(over))].map(({ things }) => {
      const thing = things[along(inletOf(0), "left")]
      return thing?.kind === "pump" && thing.wait
    })
    expect(new Set(waits).size).toBeGreaterThan(1)
  })
})
