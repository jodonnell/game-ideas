import { describe, expect, it } from "vitest"
import {
  BLUE,
  RED,
  YELLOW,
  type Colour,
} from "@/src/games/colour-works/sim/colour"
import {
  BELT_STEPS,
  flow,
  hasWay,
  isTaken,
  PUMP_STEPS,
  type Belt,
  type Blob,
  type Factory,
  type Mixer,
} from "@/src/games/colour-works/sim/factory"
import {
  CELL,
  cellAt,
  CELLS,
  centreOf,
  columnOf,
  inletOf,
  isLand,
  lakeAt,
  lakeBeside,
  neighbour,
  opposite,
  rowOf,
  SIDES,
  type Side,
} from "@/src/games/colour-works/sim/ground"
import { lineOf } from "@/src/games/colour-works/sim/clearing"
import { begin, type State } from "@/src/games/colour-works/sim/rules"
import {
  at,
  blobsAt,
  click,
  drag,
  dragOver,
  HOLD,
  LET_GO,
  play,
  PRESS,
  remove,
} from "./hands"

const START = begin(1)
const cells = Array.from({ length: CELLS }, (_, cell) => cell)
/** Open land, with room to the right and below. */
const A = at(10, 5)
const RIGHT = at(13, 5)
const DOWN = at(13, 8)

/**
 * What is in a cell, in short: `belt right`, `belt right+down` if they cross, or
 * `belt right/down` if it splits.
 */
const read = ({ factory }: State, cell: number) => {
  const thing = factory.things[cell]
  if (!thing) return null
  const exits = thing.kind === "belt" ? thing.lanes : [thing]
  const to = exits.map(
    (exit) => exit.to + ("fork" in exit && exit.fork ? `/${exit.fork.to}` : ""),
  )
  return `${thing.kind} ${to.join("+")}`
}
const count = ({ factory }: State) =>
  factory.things.filter((thing) => thing !== null).length

const wetSides = (cell: number) =>
  SIDES.filter((side) => lakeAt(neighbour(cell, side) ?? cell))
/** Where a line of belts that begins in a cell ends. */
const follow = ({ factory }: State, start: number) => {
  let cell = start
  for (let i = 0; i < CELLS; i += 1) {
    const thing = factory.things[cell]
    const to = thing?.kind === "belt" ? thing.lanes[0].to : null
    const next = to && neighbour(cell, to)
    if (!next || !factory.things[next]) break
    cell = next
  }
  return cell
}
/** The cell that the last belt of a line leads to. */
const goesTo = (state: State, start: number) => {
  const last = follow(state, start)
  const thing = state.factory.things[last]
  return thing?.kind === "belt" ? neighbour(last, thing.lanes[0].to) : last
}
/** Land with a lake on its left, and on no other side. */
const SHORE = cells.find(
  (cell) => isLand(cell) && wetSides(cell).join() === "left",
)!

describe("a click", () => {
  it("changes nothing when it is dragged off the ground", () => {
    const low = at(10, rowOf(CELLS - 1))
    const state = drag(START, at(8, rowOf(low)), at(13, rowOf(low)))
    const { x, y } = centreOf(low)
    const pulled = play(
      state,
      { pointer: { x, y }, primary: PRESS },
      { pointer: { x, y: y + CELL }, primary: HOLD },
      { pointer: { x, y: y + CELL }, primary: LET_GO },
    )
    expect(read(pulled, low)).toBe(read(state, low))
  })

  it("points a pump to the picture, wherever that is not into a lake", () => {
    const shores = cells.filter((cell) => isLand(cell) && lakeBeside(cell))
    for (const cell of shores) {
      const isWet = wetSides(cell).includes("right")
      expect(read(click(START, cell), cell) === "pump right").toBe(!isWet)
    }
  })

  it("turns a mixer past the sides that feed it", () => {
    const middle = at(12, 6)
    const fed = drag(click(START, middle), at(12, 10), middle)
    const seen = [0, 1, 2].reduce(
      (states) => [...states, click(states.at(-1)!, middle)],
      [fed],
    )
    expect(seen.map((state) => read(state, middle))).not.toContain("mixer down")
    expect(new Set(seen.map((state) => read(state, middle))).size).toBe(3)
  })

  it("puts a mixer where a line splits, and keeps both ways out", () => {
    const middle = at(12, 6)
    const line = drag(START, at(8, 6), at(16, 6))
    const split = drag(line, middle, at(12, 10))
    const mixing = click(split, middle)
    expect(read(mixing, middle)).toContain("mixer")
    for (const side of ["right", "down"] as const) {
      expect(isTaken(mixing.factory.things, middle, side)).toBe(true)
      expect(hasWay(mixing.factory.things[middle] as Mixer, side)).toBe(true)
    }
    const less = remove(mixing, neighbour(middle, "down")!)
    expect((less.factory.things[middle] as Mixer).fork).toBeNull()
  })

  it("puts a mixer on open land", () => {
    expect(read(click(START, A), A)).toBe("mixer right")
  })

  it("turns a mixer's exit away from what already feeds it", () => {
    const fed = drag(START, RIGHT, at(11, 5))
    expect(read(click(fed, A), A)).toBe("mixer down")
  })

  it("puts a pump beside a lake, facing away from it", () => {
    expect(read(click(START, SHORE), SHORE)).toBe("pump right")
  })

  it("turns what is there", () => {
    const mixer = click(START, A)
    expect(read(click(mixer, A), A)).toBe("mixer down")
  })

  it("puts a mixer into a line of belts, which goes on as before", () => {
    const middle = at(11, 5)
    const line = drag(START, A, RIGHT, DOWN)
    expect(read(click(line, middle), middle)).toBe("mixer right")
    expect(read(click(line, RIGHT), RIGHT)).toBe("mixer down")
  })

  it("in a lake puts a pump on the nearest shore that is free", () => {
    const lake = neighbour(SHORE, "left")!
    const once = click(START, lake)
    const pumps = (state: State) =>
      cells.filter((cell) => read(state, cell)?.startsWith("pump"))
    expect(pumps(once).length).toBe(1)
    expect(SIDES.map((side) => neighbour(lake, side))).toContain(pumps(once)[0])
    expect(pumps(click(once, lake)).length).toBe(2)
  })

  it("turns a pump to every side but the lake's", () => {
    for (const shore of cells.filter(
      (cell) => isLand(cell) && lakeBeside(cell),
    )) {
      const seen = new Set<string | null>()
      let state = START
      for (const _ of [...SIDES, "once more"]) {
        state = click(state, shore)
        seen.add(read(state, shore))
      }
      const dry = SIDES.filter((side) => !wetSides(shore).includes(side))
      const open = dry.filter((side) => neighbour(shore, side) !== null)
      expect(seen).toEqual(new Set(open.map((side) => `pump ${side}`)))
    }
  })

  it("does its work even if it was shorter than a step", () => {
    const tap = { isDown: false, isPressed: true, isReleased: true }
    const state = play(START, { pointer: centreOf(A), primary: tap })
    expect(read(state, A)).toBe("mixer right")
  })

  it("builds nothing on the wall or outside of the ground", () => {
    expect(count(click(START, inletOf(0)))).toBe(0)
    const outside = { x: centreOf(inletOf(0)).x * 1.3, y: centreOf(A).y }
    expect(count(dragOver(START, [outside]))).toBe(0)
  })
})

describe("a drag", () => {
  it("lays belts the way it goes, round corners too", () => {
    const state = drag(START, A, RIGHT, DOWN)
    expect(read(state, A)).toBe("belt right")
    expect(read(state, at(12, 5))).toBe("belt right")
    expect(read(state, RIGHT)).toBe("belt down")
    expect(read(state, DOWN)).toBe("belt down")
    expect(count(state)).toBe(7)
  })

  it("leaves no gaps, however fast it goes, and turns only once", () => {
    const state = drag(START, A, DOWN)
    expect(count(state)).toBe(7)
    const ways = cells.flatMap((cell) => read(state, cell) ?? [])
    expect(new Set(ways)).toEqual(new Set(["belt right", "belt down"]))
  })

  it("lays nothing before it leaves its first cell", () => {
    const state = play(START, { pointer: centreOf(A), primary: PRESS })
    expect(count(state)).toBe(0)
  })

  it("stays in its row when the hand trembles a little", () => {
    const { x, y } = centreOf(at(12, 5))
    const nearEdge = { x, y: y + (centreOf(at(12, 6)).y - y) * 0.6 }
    const state = dragOver(START, [centreOf(A), nearEdge, centreOf(RIGHT)])
    expect(read(state, at(12, 5))).toBe("belt right")
    expect(count(state)).toBe(4)
  })

  it("lays a line to where it is let go, however short it was", () => {
    const [from, to] = [centreOf(A), centreOf(neighbour(A, "right")!)]
    // Just over the edge, which is no pull yet.
    const over = { x: from.x + (to.x - from.x) * 0.55, y: from.y }
    const state = dragOver(START, [from, over])
    expect(read(state, A)).toBe("belt right")
    expect(read(state, neighbour(A, "right")!)).toBe("belt right")
    // A hand that clicks at an edge may tremble over it.
    const edge = { x: from.x + (to.x - from.x) * 0.48, y: from.y }
    expect(read(dragOver(START, [edge, over]), A)).toBe("mixer right")
  })

  it("takes back what it laid when it goes back", () => {
    const state = drag(START, A, RIGHT, at(11, 5))
    expect(count(state)).toBe(2)
    expect(read(state, at(11, 5))).toBe("belt right")
  })

  it("is no click when it comes back to where it began", () => {
    expect(count(drag(START, A, RIGHT, A))).toBe(0)
  })

  it("begins with a pump beside a lake", () => {
    const state = drag(START, SHORE, at(12, 2))
    expect(read(state, SHORE)).toBe("pump right")
    expect(read(state, neighbour(SHORE, "right")!)).toBe("belt right")
  })

  it("begins with a pump when it is pulled out of a lake", () => {
    const deep = neighbour(neighbour(SHORE, "left")!, "left")!
    const state = drag(START, deep, neighbour(SHORE, "right")!)
    expect(read(state, SHORE)).toBe("pump right")
    expect(read(state, neighbour(SHORE, "right")!)).toBe("belt right")
    expect(count(state)).toBe(2)
  })

  it("begins with a pump if it begins just off the shore, going away", () => {
    const off = neighbour(SHORE, "right")!
    const state = drag(START, off, at(12, 2))
    expect(read(state, SHORE)).toBe("pump right")
    expect(read(state, off)).toBe("belt right")
    expect(count(drag(START, off, at(12, 2), off, SHORE))).toBe(0)
  })

  it("begins with a pump beside every lake, wherever it goes from there", () => {
    const beside = (cell: number) =>
      SIDES.flatMap((side) => neighbour(cell, side) ?? [])
    const starts = cells.filter(
      (cell) =>
        isLand(cell) &&
        (lakeBeside(cell) ||
          beside(cell).some((next) => isLand(next) && lakeBeside(next))),
    )
    for (const start of starts) {
      // Towards the shore it only begins there.
      const isAway = (next: number) => lakeBeside(start) || !lakeBeside(next)
      for (const next of beside(start).filter(isLand).filter(isAway)) {
        const { factory } = drag(START, start, next)
        const pumps = factory.things.flatMap((thing, cell) =>
          thing?.kind === "pump" ? [cell] : [],
        )
        expect(pumps).toHaveLength(1)
        expect([start, ...beside(start)]).toContain(pumps[0])
        const [pump] = pumps
        const { to } = factory.things[pump] as { to: Side }
        expect(factory.things[neighbour(pump, to)!]?.kind).toBe("belt")
      }
    }
  })

  it("begins at the shore if it went there first", () => {
    const off = neighbour(SHORE, "right")!
    const up = neighbour(SHORE, "up")!
    const far = neighbour(up, "right")!
    expect(count(drag(START, off, SHORE))).toBe(0)
    const state = drag(START, off, SHORE, up, far)
    expect(read(state, SHORE)).toBe("pump up")
    expect(read(state, off)).toBeNull()
  })

  it("turns a pump that led nowhere to a line that begins beside it", () => {
    const off = neighbour(SHORE, "right")!
    const state = drag(drag(START, SHORE, off), off, neighbour(off, "right")!)
    const idle = click(START, SHORE)
    const turned = drag(click(idle, SHORE), off, neighbour(off, "right")!)
    expect(read(state, SHORE)).toBe("pump right")
    expect(read(turned, SHORE)).toBe("pump right")
  })

  it("turns its end to a mixer or an inlet that it stops beside", () => {
    const mixer = click(START, at(12, 4))
    const past = drag(mixer, A, at(12, 5))
    expect(read(past, at(12, 5))).toBe("belt up")
    const inlet = inletOf(1)
    const beside = neighbour(inlet, "left")!
    const above = neighbour(beside, "up")!
    expect(read(drag(START, neighbour(above, "up")!, beside), beside)).toBe(
      "belt right",
    )
  })

  it("leaves its end as it is where that leads on", () => {
    const mixers = click(click(START, at(12, 4)), at(13, 5))
    expect(read(drag(mixers, A, at(12, 5)), at(12, 5))).toBe("belt right")
  })

  it("only aims a machine that it begins at", () => {
    const state = drag(click(START, A), A, at(10, 7))
    expect(read(state, A)).toBe("mixer down")
    expect(count(state)).toBe(3)
  })

  it("leaves a machine as it is that it ends at", () => {
    const state = drag(click(START, RIGHT), A, RIGHT)
    expect(read(state, RIGHT)).toBe("mixer right")
    expect(read(state, at(12, 5))).toBe("belt right")
  })

  it("turns a mixer's exit to where nothing stands, if it can", () => {
    // A belt above would take what comes out, and one comes in from the left.
    const over = drag(START, at(8, 4), at(14, 4))
    const fed = drag(click(over, A), at(8, 5), A)
    expect(read(drag(fed, at(13, 5), A), A)).toBe("mixer down")
  })

  it("turns a mixer's exit out of its way", () => {
    const state = drag(click(START, A), RIGHT, A)
    expect(read(state, at(11, 5))).toBe("belt left")
    expect(read(state, A)).not.toBe("mixer right")
  })

  it("ends in an inlet, and doesn't go past it", () => {
    const inlet = inletOf(1)
    const before = neighbour(inlet, "left")!
    const past = { x: centreOf(inlet).x * 1.2, y: centreOf(inlet).y }
    const state = dragOver(START, [centreOf(before), past])
    expect(read(state, before)).toBe("belt right")
    expect(count(state)).toBe(1)
  })

  it("lays nothing if it begins on the wall", () => {
    const wall = neighbour(inletOf(1), "down")!
    expect(count(drag(START, wall, at(17, 5)))).toBe(0)
  })

  it("stops at a lake", () => {
    const state = drag(click(START, at(5, 5)), at(5, 5), at(5, 8))
    expect(count(state)).toBe(2)
    expect(cells.some((cell) => lakeAt(cell) && read(state, cell))).toBe(false)
  })

  it("leads round a lake that it was pulled over", () => {
    const goal = at(5, 11)
    const state = drag(click(START, at(5, 5)), at(5, 5), at(5, 8), goal)
    expect(follow(state, at(5, 6))).toBe(goal)
    expect(cells.some((cell) => lakeAt(cell) && read(state, cell))).toBe(false)
  })

  it("leads round a pump, and leaves it as it is", () => {
    const wall = click(START, SHORE)
    const above = at(columnOf(SHORE), rowOf(SHORE) - 2)
    const below = at(columnOf(SHORE), rowOf(SHORE) + 2)
    const state = drag(wall, above, below)
    expect(read(state, SHORE)).toBe("pump right")
    expect(follow(state, above)).toBe(below)
  })
})

describe("a drag over other belts", () => {
  const row = drag(START, at(9, 5), RIGHT)
  const middle = at(11, 5)

  it("crosses a belt that it goes straight over", () => {
    const state = drag(row, at(11, 3), at(11, 7))
    expect(read(state, middle)).toBe("belt right+down")
  })

  it("leaves a bridge as it is that it begins at", () => {
    const bridge = drag(row, at(11, 3), at(11, 7))
    const state = drag(bridge, middle, at(11, 6))
    expect(read(state, middle)).toBe("belt right+down")
  })

  it("leaves no paint on it that had come round a corner", () => {
    const corner = drag(START, SHORE, at(9, 2), at(9, 5))
    const full = play(corner, ...Array(20 * BELT_STEPS).fill({}))
    // What fed the corner goes, and the new line comes the same way.
    const cut = play(
      full,
      { pointer: centreOf(at(8, 2)), secondary: PRESS },
      { pointer: centreOf(at(7, 2)), secondary: HOLD },
      { pointer: centreOf(at(7, 2)), secondary: LET_GO },
    )
    const crossed = drag(cut, at(8, 2), at(12, 2))
    const thing = crossed.factory.things[at(9, 2)]
    const lanes = thing?.kind === "belt" ? thing.lanes : []
    expect(lanes.length).toBe(2)
    for (const { to, blobs } of lanes) {
      expect(blobs.every(({ from }) => from === opposite(to))).toBe(true)
    }
  })

  it("joins a belt that it stops at", () => {
    const state = drag(row, at(11, 3), middle)
    expect(read(state, at(11, 4))).toBe("belt down")
    expect(read(state, middle)).toBe("belt right")
  })

  it("goes on over a belt that it stops at, right before a mixer", () => {
    const state = drag(click(row, at(11, 6)), at(11, 3), middle)
    expect(read(state, middle)).toBe("belt right+down")
  })

  it("goes round a corner of another line, and leaves that as it was", () => {
    const corner = drag(START, A, RIGHT, DOWN)
    const state = drag(corner, at(13, 2), at(13, 4), at(9, 5))
    const crossed = drag(corner, at(15, 5), at(11, 5))
    for (const cell of [at(12, 5), RIGHT, at(13, 6)]) {
      expect(read(crossed, cell)).toBe(read(corner, cell))
    }
    expect(read(crossed, at(11, 5))).not.toBeNull()
    expect(read(state, RIGHT)).toBe(read(corner, RIGHT))
  })

  it("leads a line on to an inlet that it stops short of", () => {
    const inlet = inletOf(1)
    const [column, y] = [columnOf(inlet), rowOf(inlet)]
    for (const end of [
      at(column - 1, y),
      at(column - 2, y),
      at(column - 1, y + 1),
      at(column - 1, y - 1),
    ]) {
      const state = drag(START, at(10, 5), end)
      expect(goesTo(state, at(10, 5))).toBe(inlet)
    }
  })

  it("leads no line on that stops further away, or where something stands", () => {
    const inlet = inletOf(1)
    const [column, y] = [columnOf(inlet), rowOf(inlet)]
    const far = at(column - 4, y)
    expect(goesTo(drag(START, at(10, 5), far), at(10, 5))).not.toBe(inlet)
    const blocked = click(START, at(column - 1, y))
    const state = drag(blocked, at(10, 5), at(column - 1, y + 2))
    expect(read(state, at(column - 1, y))).toContain("mixer")
  })

  it("doesn't take a line along that it comes into from the side", () => {
    const y = rowOf(inletOf(1))
    const line = drag(START, at(9, y), inletOf(1))
    const state = drag(line, at(11, y - 2), at(11, y), at(12, y), at(12, y + 3))
    for (const column of [11, 12, 13]) {
      expect(read(state, at(column, y))).toContain("belt right")
    }
    expect(follow(state, at(9, y))).toBe(follow(line, at(9, y)))
  })

  it("crosses a line whose corner it can't leave, instead of splitting it", () => {
    const corner = at(12, 7)
    const leaves = inletOf(1)
    const up = at(12, rowOf(leaves))
    const other = drag(START, at(8, 7), corner, up, leaves)
    // It goes along to the corner, and is then pulled away from that line.
    const state = drag(other, at(9, 12), at(10, 9), corner, at(15, 5))
    expect(cells.filter((cell) => read(state, cell)?.includes("/"))).toEqual([])
    // All of the other line leads where it did, if maybe under a bridge.
    const waysOf = ({ factory }: State, cell: number) => {
      const thing = factory.things[cell]
      return thing?.kind === "belt" ? thing.lanes.map(({ to }) => to) : []
    }
    const old = cells.filter((cell) => waysOf(other, cell).length > 0)
    for (const cell of old) {
      expect(waysOf(state, cell)).toContain(waysOf(other, cell)[0])
    }
    expect(count(state)).toBeGreaterThan(count(other))
  })

  it("crosses a line that it began beside, instead of splitting it", () => {
    const other = drag(START, at(8, 7), at(18, 7))
    const state = drag(other, at(10, 6), at(10, 7), at(11, 7), at(11, 8))
    expect(read(state, at(10, 7))).toBe("belt right+down")
    expect(read(state, at(11, 7))).toBe("belt right")
  })

  it("shrinks back to where it is pulled to on itself", () => {
    const [bend, low] = [at(14, 5), at(14, 9)]
    const once = drag(START, A, bend, low, at(11, 9))
    // Straight back over open ground, onto the first stretch.
    const state = drag(START, A, bend, low, at(11, 9), at(12, 5))
    expect(count(state)).toBe(count(drag(START, A, at(12, 5))))
    expect(count(state)).toBeLessThan(count(once))
    expect(read(state, at(12, 5))).toBe("belt right")
  })

  it("splits a line towards a side where a belt led into it", () => {
    const line = drag(START, at(8, 4), at(16, 4))
    const joined = drag(line, at(12, 9), at(12, 4))
    const state = drag(joined, at(12, 4), at(12, 9))
    expect(read(state, at(12, 4))).toBe("belt right/down")
    expect(read(state, at(12, 6))).toBe("belt down")
  })

  it("brings the paint of the lake it begins in, though a belt is in the way", () => {
    const low = cells.findLast((cell) => lakeAt(cell) === YELLOW)!
    const below = rowOf(low) + 1
    const other = drag(START, at(2, below), at(12, below))
    const goal = at(9, below + 4)
    const state = drag(other, low, neighbour(low, "down")!, goal)
    const pumps = cells.filter((cell) => read(state, cell)?.includes("pump"))
    expect(pumps.map((cell) => lakeBeside(cell))).toContain(YELLOW)
    for (let column = 2; column < 12; column += 1) {
      expect(read(state, at(column, below))).not.toContain("/")
    }
    const later = play(state, ...Array(20 * BELT_STEPS).fill({}))
    expect(blobsAt(later.factory, goal)[0]?.colour).toBe(YELLOW)
  })

  it("lets a pump feed two lines, one after the other", () => {
    const [first, second] = [at(12, rowOf(SHORE)), at(columnOf(SHORE), 0)]
    const state = drag(drag(START, SHORE, first), SHORE, second)
    const wait = Array(20 * BELT_STEPS).fill({})
    const fed = (cell: number) => blobsAt(play(state, ...wait).factory, cell)
    expect(read(state, SHORE)).toBe("pump right/up")
    expect(fed(first).length).toBeGreaterThan(0)
    expect(fed(second).length).toBeGreaterThan(0)
    // Without one of them, all of it goes to the other.
    const less = remove(state, second)
    expect(read(less, SHORE)).toBe("pump right")
  })

  it("turns a pump that leads nowhere yet", () => {
    const state = drag(click(START, SHORE), SHORE, at(columnOf(SHORE), 0))
    expect(read(state, SHORE)).toBe("pump up")
  })

  it("never cuts off one of two branches for a third", () => {
    const line = drag(START, at(8, 6), at(16, 6))
    const two = drag(line, at(12, 6), at(12, 10))
    const state = drag(two, at(12, 6), at(12, 2))
    expect(read(state, at(12, 6))).toBe("belt right/down")
    // It branches off where there is still room.
    expect(read(state, at(12, 2))).not.toBeNull()
    const splits = cells.filter((cell) => read(state, cell)?.includes("/"))
    expect(splits.length).toBe(2)
  })

  it("doesn't hook around a line to go against it", () => {
    const other = drag(START, at(12, 14), at(12, 5))
    // Diagonally into it, and on the way that it comes from.
    const pulled = [at(9, 8), at(10, 8), at(11, 8), at(12, 8), at(12, 9)]
    const state = drag(other, ...pulled)
    expect(read(state, at(12, 8))).toBe("belt up")
    expect(read(state, at(13, 8))).toBeNull()
    expect(read(state, at(12, 9))).toBe("belt up")
    // But from there it can go on over it.
    expect(read(drag(other, ...pulled, at(14, 9)), at(14, 9))).not.toBeNull()
  })

  it("goes around a mixer that leads on, and into one that it ends at", () => {
    const mixing = drag(click(START, A), A, RIGHT)
    const past = drag(mixing, at(10, 2), at(10, 8))
    expect(read(past, A)).toBe("mixer right")
    expect(read(past, at(10, 8))).toBe("belt down")
    expect(follow(past, at(10, 2))).toBe(at(10, 8))
    expect(follow(drag(mixing, at(10, 2), A), at(10, 2))).toBe(A)
  })

  it("splits a belt that it begins at", () => {
    const state = drag(row, middle, at(11, 8))
    expect(read(state, middle)).toBe("belt right/down")
    expect(read(state, at(11, 6))).toBe("belt down")
    expect(read(state, at(12, 5))).toBe("belt right")
  })

  it("splits a line where it leaves it, after following it", () => {
    const state = drag(row, A, middle, at(11, 8))
    expect(read(state, A)).toBe("belt right")
    expect(read(state, middle)).toBe("belt right/down")
  })

  it("splits a line at its corner, when it goes straight on there", () => {
    const corner = drag(START, A, RIGHT, DOWN)
    const state = drag(corner, middle, at(16, 5))
    expect(read(state, RIGHT)).toBe("belt down/right")
    expect(read(state, at(14, 5))).toBe("belt right")
  })

  it("splits what comes out of a mixer that leads on", () => {
    const mixing = drag(click(START, A), A, RIGHT)
    const state = drag(mixing, A, at(10, 8))
    expect(read(state, A)).toBe("mixer right/down")
    // Before that, it only turns it.
    expect(read(drag(click(START, A), A, at(10, 8)), A)).toBe("mixer down")
  })

  it("doesn't split a new line that turns right before another", () => {
    const turn = at(11, 4)
    const state = drag(row, at(11, 2), turn, at(12, 4), at(12, 3))
    expect(read(state, turn)).toBe("belt right")
    expect(read(state, middle)).toBe("belt right")
  })

  it("doesn't split a line that it turns round", () => {
    const line = drag(row, at(11, 8), at(11, 6), at(12, 6))
    const state = drag(line, at(13, 6), at(12, 6), at(11, 6), at(11, 7))
    expect(read(state, at(11, 6))).not.toContain("/")
  })

  it("takes paint from a belt that is full", () => {
    // It ends on open ground, so all of it waits.
    const line = drag(START, SHORE, at(14, rowOf(SHORE)))
    const wait = (state: State) => ({
      ...state,
      factory: Array.from({ length: 40 * BELT_STEPS }).reduce<Factory>(
        (now) => flow(now),
        state.factory,
      ),
    })
    const from = at(12, rowOf(SHORE))
    const end = at(12, rowOf(SHORE) + 3)
    const state = wait(drag(wait(line), from, end))
    expect(read(state, from)).toBe("belt right/down")
    expect(blobsAt(state.factory, end).length).toBeGreaterThan(0)
  })

  it("leaves no paint on top of other paint when a split ends", () => {
    const split = drag(row, middle, at(11, 8))
    const blob = { colour: BLUE, from: "left", isMoving: true } as const
    const [lane] = (split.factory.things[middle] as Belt).lanes
    const full: Belt = {
      kind: "belt",
      lanes: [
        {
          ...lane,
          blobs: [
            { ...blob, to: "right", at: 0 },
            { ...blob, to: "down", at: BELT_STEPS },
            { ...blob, to: "down", at: BELT_STEPS / 2 + 1 },
          ],
        },
      ],
    }
    const things = split.factory.things.with(middle, full)
    // Both ways lead to nothing, so it is turned.
    const loose = things.with(at(12, 5), null).with(at(11, 6), null)
    const factory = { ...split.factory, things: loose }
    const turned = play(
      { ...split, factory },
      { pointer: centreOf(middle), primary: PRESS },
      { pointer: centreOf(at(11, 4)), primary: HOLD },
    )
    expect(read(turned, middle)).toBe("belt up")
    // The first has gone on, and the last is in its place behind that.
    expect(blobsAt(turned.factory, at(11, 4))).toHaveLength(1)
    expect(blobsAt(turned.factory, middle)).toHaveLength(1)
  })

  it("joins a split that a line comes to, and lays no bridge there", () => {
    const state = drag(row, middle, at(11, 8))
    const crossed = drag(state, at(11, 3), middle, at(11, 7))
    expect(read(crossed, middle)).toBe("belt right/down")
  })

  it("sends nothing back out where it came in", () => {
    // What it came by is gone, but the paint is still there.
    const blob: Blob = {
      colour: BLUE,
      from: "down",
      to: "right",
      at: 3,
      isMoving: true,
    }
    const wet: Belt = {
      kind: "belt",
      lanes: [{ to: "right", fork: null, blobs: [blob] }],
    }
    const factory = {
      ...row.factory,
      things: row.factory.things.with(middle, wet),
    }
    const split = drag({ ...row, factory }, middle, at(11, 8))
    expect(read(split, middle)).toBe("belt right/down")
    expect(blobsAt(split.factory, middle)).toEqual([])
  })

  it("puts a splitting belt back as it was when it goes back", () => {
    const state = drag(row, middle, at(11, 8), middle)
    expect(state.factory.things).toEqual(row.factory.things)
  })

  it("doesn't split a belt any more once a branch is gone", () => {
    const state = drag(row, middle, at(11, 8))
    const swept = play(
      state,
      { pointer: centreOf(at(11, 8)), secondary: PRESS },
      { pointer: centreOf(at(11, 6)), secondary: HOLD },
      { pointer: centreOf(at(11, 6)), secondary: LET_GO },
    )
    expect(read(swept, middle)).toBe("belt right")
    expect(read(remove(state, at(11, 7)), middle)).toBe("belt right")
    // What was the branch is now all of it.
    expect(read(remove(state, at(12, 5)), middle)).toBe("belt down")
  })

  it("carries on from a belt that ends there, as that leads nowhere", () => {
    const state = drag(row, at(13, 3), at(13, 7))
    expect(read(state, RIGHT)).toBe("belt down")
  })

  it("turns belts round that it goes against", () => {
    const state = drag(row, RIGHT, at(9, 5))
    for (const column of [10, 11, 12, 13]) {
      expect(read(state, at(column, 5))).toBe("belt left")
    }
  })

  it("leaks nothing into a belt that it only points to on its way", () => {
    const wait = Array(4 * PUMP_STEPS).fill({})
    const other = play(drag(START, at(6, 2), at(7, 2), at(7, 15), at(17, 15)))
    const red = play(drag(other, at(5, 13), at(10, 13)), ...wait)
    // One cell above the other line, and pointing down into it.
    const held = [at(10, 13), at(10, 14)].map((cell, i) => ({
      pointer: centreOf(cell),
      primary: i === 0 ? PRESS : HOLD,
    }))
    const state = play(red, ...held, ...wait.map(() => held[1]))
    const isRed = (cell: number) =>
      blobsAt(state.factory, cell).some(({ colour }) => colour === RED)
    expect(isRed(at(10, 14))).toBe(true)
    expect(cells.filter((cell) => rowOf(cell) === 15).some(isRed)).toBe(false)
  })

  it("brings no paint into a belt before it is let go", () => {
    const running = play(
      drag(START, SHORE, at(12, 2)),
      ...Array(2 * BELT_STEPS).fill({}),
    )
    const other = drag(START, at(9, 6), at(14, 6))
    const things = running.factory.things.map(
      (thing, cell) => thing ?? other.factory.things[cell],
    )
    const both = { ...running, factory: { ...running.factory, things } }
    const target = at(11, 6)
    const held = play(
      both,
      { pointer: centreOf(at(12, 2)), primary: PRESS },
      { pointer: centreOf(at(11, 4)), primary: HOLD },
      ...Array(20 * BELT_STEPS).fill({
        pointer: centreOf(target),
        primary: HOLD,
      }),
    )
    const blobs = ({ factory }: State) => {
      const thing = factory.things[target]
      return thing?.kind === "belt" ? thing.lanes[0].blobs.length : 0
    }
    expect(blobs(held)).toBe(0)
    const pointer = centreOf(target)
    const letGo = play(held, { pointer, primary: LET_GO }, {}, {})
    expect(blobs(letGo)).toBeGreaterThan(0)
  })

  it("puts back what it crossed when it goes back", () => {
    const state = drag(row, at(11, 3), at(11, 7), at(11, 4))
    expect(read(state, middle)).toBe("belt right")
    expect(read(state, at(11, 6))).toBeNull()
  })

  it("keeps the paint that is on a belt which it crosses", () => {
    const line = drag(START, SHORE, at(12, rowOf(SHORE)))
    const crossed = at(9, rowOf(SHORE))
    const running = play(line, ...Array(20 * BELT_STEPS).fill({}))
    const crossing = drag(running, at(9, 0), at(9, rowOf(SHORE) + 2))
    const steps = crossing.steps - running.steps
    const alone = play(running, ...Array(steps).fill({}))
    expect(read(crossing, crossed)).toContain("+")
    const blobs = blobsAt(alone.factory, crossed)
    expect(blobs.length).toBeGreaterThan(0)
    expect(blobsAt(crossing.factory, crossed)).toEqual(blobs)
  })
})

describe("removing", () => {
  it("clears a cell", () => {
    expect(count(remove(click(START, A), A))).toBe(0)
  })

  it("clears all that a hand sweeps over, however fast", () => {
    const state = play(
      drag(START, A, RIGHT),
      { pointer: centreOf(A), secondary: PRESS },
      { pointer: centreOf(RIGHT), secondary: HOLD },
    )
    expect(count(state)).toBe(0)
  })
})

describe("removing where belts meet", () => {
  const under = drag(START, at(9, 5), RIGHT)
  const bridge = at(11, 5)
  const crossed = drag(under, at(11, 3), at(11, 7))
  const sweepOver = (state: State, ...places: readonly number[]) =>
    play(
      state,
      ...places.map((cell, i) => ({
        pointer: centreOf(cell),
        secondary: i === 0 ? PRESS : HOLD,
      })),
      { secondary: LET_GO },
    )

  it("takes only the belt that is swept along, over or under", () => {
    const over = sweepOver(crossed, at(11, 3), at(11, 7))
    expect(over.factory.things).toEqual(under.factory.things)
    const below = sweepOver(crossed, at(9, 5), RIGHT)
    expect(read(below, bridge)).toBe("belt down")
    expect(count(below)).toBe(5)
  })

  it("takes a whole line with one click, and its pump", () => {
    const line = drag(START, SHORE, at(9, 2), at(9, 4))
    expect(count(remove(line, at(8, 2)))).toBe(0)
  })

  it("leaves what the line crosses", () => {
    expect(remove(crossed, at(11, 4)).factory.things).toEqual(
      under.factory.things,
    )
    expect(count(remove(crossed, at(10, 5)))).toBe(5)
    // On the bridge itself it takes the one on top.
    expect(read(remove(crossed, bridge), bridge)).toBe("belt right")
  })

  it("leaves the machines at its end, and other lines that it joins", () => {
    const toMixer = drag(click(START, at(12, 7)), A, at(12, 5), at(12, 7))
    expect(count(remove(toMixer, A))).toBe(1)
    const joined = drag(under, at(11, 3), bridge)
    expect(remove(joined, at(11, 3)).factory.things).toEqual(
      under.factory.things,
    )
  })

  it("takes the dry one of two that cross, whichever is on top", () => {
    const wet = drag(under, SHORE, at(11, 2), at(11, 7))
    expect(read(wet, bridge)).toBe("belt right+down")
    expect(read(remove(wet, bridge), bridge)).toBe("belt down")
  })

  it("takes only a machine if that is clicked", () => {
    const toMixer = drag(click(START, RIGHT), A, RIGHT)
    expect(count(remove(toMixer, RIGHT))).toBe(count(toMixer) - 1)
  })
})

describe("a line that is laid backwards", () => {
  const sky = inletOf(0)
  const beside = neighbour(sky, "left")!
  const shore = cells.findLast(
    (cell) => rowOf(cell) === rowOf(sky) && lakeBeside(cell) && isLand(cell),
  )!
  const middle = at(12, rowOf(sky))

  it("brings paint from there to the inlet where it began", () => {
    for (const start of [beside, sky]) {
      const state = drag(START, start, middle, shore)
      expect(read(state, shore)).toBe("pump right")
      expect(goesTo(state, neighbour(shore, "right")!)).toBe(sky)
    }
  })

  it("may be let go in the lake itself", () => {
    const state = drag(START, beside, neighbour(shore, "left")!)
    expect(read(state, shore)).toBe("pump right")
  })

  it("feeds the mixer that it began from", () => {
    const state = drag(click(START, middle), middle, shore)
    expect(read(state, middle)).toBe("mixer right")
    expect(goesTo(state, neighbour(shore, "right")!)).toBe(middle)
  })

  it("leads to the inlet from wherever it ends", () => {
    const state = drag(START, beside, middle)
    expect(goesTo(state, middle)).toBe(sky)
  })

  it("leads to the inlet from a mixer or another line", () => {
    const mixed = drag(click(START, middle), beside, middle)
    expect(read(mixed, middle)).toBe("mixer right")
    expect(goesTo(mixed, neighbour(middle, "right")!)).toBe(sky)

    const [from, to] = [at(12, 6), at(18, 6)]
    const other = drag(START, from, to)
    const split = drag(other, beside, at(15, rowOf(sky)), at(15, 6))
    expect(read(split, at(15, 6))).toBe("belt right/up")
    expect(goesTo(split, at(15, 5))).toBe(sky)
  })

  it("fetches paint from another line for a mixer that has none yet", () => {
    const line = drag(START, shore, sky)
    const mixed = click(line, at(12, 6))
    const state = drag(mixed, at(12, 6), middle)
    expect(read(state, middle)).toBe("belt right/down")
    expect(read(state, at(12, 5))).toBe("belt down")
    expect(read(state, at(12, 6))).toBe("mixer right")
  })

  it("leads out of a mixer that has its paints", () => {
    const line = drag(START, shore, sky)
    const low = at(12, 6)
    const fed = drag(drag(click(line, low), at(9, 6), low), at(12, 9), low)
    const state = drag(fed, low, middle)
    expect(read(state, at(12, 5))).toBe("belt up")
    expect(read(state, middle)).toBe("belt right")
  })

  it("isn't begun by a click on an inlet", () => {
    expect(count(click(START, sky))).toBe(0)
  })

  it("stays as it is if it brings paint already", () => {
    const start = at(5, 13)
    const state = drag(START, start, middle, shore)
    expect(read(state, start)).toContain("pump")
    expect(read(state, shore)).toContain("belt")
  })
})

describe("the line that a click with the other button would take", () => {
  it("is all that goes, and nothing else", () => {
    const line = drag(START, at(8, 6), at(16, 6))
    const crossed = drag(line, at(12, 3), at(12, 9))
    const middle = at(12, 6)
    const { things } = crossed.factory
    const lanes = (cell: number) => {
      const thing = things[cell]
      return thing?.kind === "belt" ? thing.lanes : []
    }
    const marked = lineOf(things, at(10, 6))
    expect(marked.has(lanes(at(10, 6))[0])).toBe(true)
    expect(marked.has(lanes(at(12, 4))[0])).toBe(false)
    expect(lanes(middle).filter((lane) => marked.has(lane))).toHaveLength(1)
    const left = remove(crossed, at(10, 6))
    expect(count(crossed) - count(left)).toBe(marked.size - 1)
  })
})

describe("a mixer that is taken out again", () => {
  const middle = at(12, 6)
  const line = drag(START, at(8, 6), at(16, 6))

  it("leaves the line whole that it was put into", () => {
    const state = remove(click(line, middle), middle)
    expect(read(state, middle)).toBe("belt right")
    const split = drag(line, middle, at(12, 10))
    const back = remove(click(split, middle), middle)
    expect(read(back, middle)).toBe(read(split, middle))
  })

  it("leaves nothing where more lines met, as their paints would run together", () => {
    const fed = drag(click(line, middle), at(12, 10), middle)
    expect(read(remove(fed, middle), middle)).toBeNull()
  })
})

describe("sweeping", () => {
  it("clears nothing from outside of the ground", () => {
    const low = rowOf(CELLS - 1)
    const line = drag(START, at(8, low), at(14, low))
    const below = (column: number) => {
      const { x, y } = centreOf(at(column, low))
      return { x, y: y + CELL }
    }
    const state = play(
      line,
      { pointer: below(7), secondary: PRESS },
      { pointer: below(15), secondary: HOLD },
      {},
    )
    expect(count(state)).toBe(count(line))
  })
})

describe("undoing", () => {
  const tap = { isDown: false, isPressed: true, isReleased: true }
  const undo = (state: State) => play(state, { use: tap })

  it("takes back a whole line, and then what was before it", () => {
    const state = drag(click(START, A), at(10, 8), DOWN)
    const once = undo(state)
    expect(count(once)).toBe(1)
    expect(read(once, A)).toBe("mixer right")
    expect(count(undo(once))).toBe(0)
    expect(count(undo(undo(once)))).toBe(0)
  })

  it("brings back all that one sweep removed", () => {
    const line = drag(START, A, RIGHT)
    const swept = play(
      line,
      { pointer: centreOf(A), secondary: PRESS },
      { pointer: centreOf(RIGHT), secondary: HOLD },
      {},
    )
    expect(count(swept)).toBe(0)
    expect(count(undo(swept))).toBe(count(line))
  })

  it("takes back the paint that a line brought into others", () => {
    const y = rowOf(inletOf(1))
    const wait = Array(20 * BELT_STEPS).fill({})
    const line = play(drag(START, at(6, 1), at(9, y), inletOf(1)), ...wait)
    const from = cells.find((cell) => lakeBeside(cell) === YELLOW)!
    const mixed = play(drag(line, from, at(12, y + 2), at(12, y)), ...wait)
    const has = ({ factory }: State, paint: Colour) =>
      cells.some((cell) =>
        blobsAt(factory, cell).some(({ colour }) => colour === paint),
      )
    expect(has(mixed, YELLOW)).toBe(true)
    expect(has(undo(mixed), YELLOW)).toBe(false)
    expect(has(undo(mixed), BLUE)).toBe(true)
  })

  it("leaves the paint of a line alone that the undone one crossed", () => {
    const wait = Array(20 * BELT_STEPS).fill({})
    const line = drag(START, SHORE, at(12, rowOf(SHORE)))
    const middle = at(10, rowOf(SHORE))
    const cross = [10, 10].map((column, i) => at(column, 4 * i))
    const crossed = play(drag(line, ...cross), ...wait)
    expect(read(crossed, middle)).toContain("+")
    const after = neighbour(middle, "right")!
    for (const cell of [middle, after]) {
      const blobs = blobsAt(crossed.factory, cell)
      expect(blobs.length).toBeGreaterThan(0)
      expect(blobsAt(undo(crossed).factory, cell).length).toBe(blobs.length)
    }
  })

  it("remembers nothing of a line that was pulled all the way back", () => {
    const [first, second] = [at(10, 5), at(14, 5)]
    const one = click(START, first)
    const state = drag(one, at(10, 9), second, at(10, 9))
    expect(count(state)).toBe(1)
    expect(count(undo(state))).toBe(0)
  })

  it("remembers nothing of a hand that changed nothing", () => {
    const state = remove(click(START, A), RIGHT)
    expect(count(undo(play(state, {})))).toBe(0)
  })
})

describe("without a mouse", () => {
  const move = (side: Side) => ({
    x: side === "right" ? 1 : side === "left" ? -1 : 0,
    y: side === "down" ? 1 : side === "up" ? -1 : 0,
  })
  const pointed = play(START, { pointer: centreOf(A) }, { pointer: null })
  const tap = { isDown: false, isPressed: true, isReleased: true }

  it("moves the cursor by one cell for each push", () => {
    const state = play(
      pointed,
      { move: move("right") },
      { move: move("right") },
      {},
      { move: move("down") },
      {},
      { primary: tap },
    )
    expect(read(state, at(11, 6))).toBe("mixer right")
  })

  it("goes on while the push is held", () => {
    const held = Array(60).fill({ move: move("right") })
    const { cursor } = play(pointed, ...held)
    expect(cursor.x).toBeGreaterThan(centreOf(RIGHT).x)
  })

  it("lays belts while the button is held", () => {
    const state = play(
      pointed,
      { primary: PRESS },
      { primary: HOLD, move: move("right") },
      { primary: HOLD },
      { primary: HOLD, move: move("down") },
      { primary: LET_GO },
    )
    expect(read(state, A)).toBe("belt right")
    expect(read(state, at(11, 5))).toBe("belt down")
    expect(count(state)).toBe(3)
  })

  it("begins where a line to the first inlet can begin", () => {
    const first = inletOf(0)
    const way = Array(60).fill({ primary: HOLD, move: move("right") })
    const state = play(START, { primary: PRESS }, ...way, { primary: LET_GO })
    expect(read(state, cellAt(START.cursor)!)).toBe("pump right")
    expect(rowOf(cellAt(START.cursor)!)).toBe(rowOf(first))
  })

  it("isn't pulled back by a mouse that lies still", () => {
    const pointer = centreOf(A)
    const state = play(
      START,
      { pointer },
      { pointer, move: move("right") },
      { pointer },
    )
    expect(state.cursor).toEqual(centreOf(at(11, 5)))
  })

  it("stays on the ground", () => {
    const held = Array(600).fill({ move: move("left") })
    expect(play(pointed, ...held).cursor.x).toBe(centreOf(0).x)
  })
})
