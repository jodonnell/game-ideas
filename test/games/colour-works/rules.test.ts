import { describe, expect, it } from "vitest"
import { blend, BLUE, RED, YELLOW } from "@/src/games/colour-works/sim/colour"
import { isPainted, PUMP_STEPS } from "@/src/games/colour-works/sim/factory"
import { CELLS, centreOf, inletOf } from "@/src/games/colour-works/sim/ground"
import { PARTS } from "@/src/games/colour-works/sim/picture"
import { begin, outcome, type State } from "@/src/games/colour-works/sim/rules"
import { FIELD } from "@/src/sim/field"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { at, click, drag, play, remove } from "./hands"

const painted = (state: State): State => ({
  ...state,
  factory: {
    ...state.factory,
    parts: PARTS.map(({ amount, wants }) => ({
      filled: amount,
      wrong: null,
      paint: wants,
    })),
  },
})

describe("the end", () => {
  it("doesn't come before the whole picture is painted", () => {
    const state = painted(begin(1))
    const parts = [...state.factory.parts]
    parts[1] = { ...parts[1], filled: PARTS[1].amount - 1 }
    expect(
      outcome({ ...state, factory: { ...state.factory, parts } }),
    ).toBeNull()
    expect(outcome(state)).not.toBeNull()
  })

  it("shows the time it took, which has stopped", () => {
    const minuteAndABit = (60 + 5) * STEPS_PER_SECOND
    const state = painted({ ...begin(1), steps: minuteAndABit })
    expect(outcome(state)).toContain("1:05")
    expect(outcome(play(state, ...Array(STEPS_PER_SECOND).fill({})))).toBe(
      outcome(state),
    )
  })

  it("counts the most mixers that worked at once", () => {
    // Blue and yellow from above and below, and yellow and red.
    const [green, orange] = [at(10, 4), at(12, 11)]
    const built = [
      [at(5, 2), at(10, 2), green],
      [at(6, 7), at(10, 7), green],
      [at(7, 9), at(12, 9), orange],
      [at(5, 14), at(12, 14), orange],
    ].reduce(
      (now, line) => drag(now, ...line),
      click(click(begin(1), green), orange),
    )
    const wait = Array(20 * STEPS_PER_SECOND).fill({})
    const two = play(built, ...wait)
    expect(two.mixers).toEqual([blend([BLUE, YELLOW]), blend([RED, YELLOW])])
    const none = [green, orange].reduce(remove, two)
    expect(play(none, ...wait).mixers).toHaveLength(2)
  })

  it("doesn't count a mixer that never mixed", () => {
    expect(play(click(begin(1), at(10, 5)), {}, {}).mixers).toEqual([])
  })

  it("counts the steps until then", () => {
    expect(play(begin(1), {}, {}).steps).toBe(2)
  })
})

describe("after the end", () => {
  const over = painted(begin(1))
  it("is only poked by a press, which builds and removes nothing", () => {
    const line = painted(drag(begin(1), at(10, 5), at(14, 5)))
    const poked = remove(click(line, at(10, 8)), at(12, 5))
    expect(poked.pokes).toBe(1)
    expect(poked.cursor).toEqual(centreOf(at(12, 5)))
    const isThere = ({ factory }: State) => factory.things.map(Boolean)
    expect(isThere(poked)).toEqual(isThere(line))
  })

  it("lets the cursor be pushed all over the picture, but not out of the field", () => {
    const right = { move: { x: 1, y: 0 } }
    const { cursor } = play(over, ...Array(10 * STEPS_PER_SECOND).fill(right))
    expect(cursor.x).toBeGreaterThan(centreOf(inletOf(0)).x)
    expect(cursor.x).toBeLessThanOrEqual(FIELD.width)
  })
})

describe("the whole picture", () => {
  type Place = readonly [column: number, row: number]
  /** Clicks in one place, or drags over more. */
  const build = (state: State, ...lines: readonly (readonly Place[])[]) =>
    lines.reduce((now, line) => {
      const cells = line.map(([column, row]) => at(column, row))
      return cells.length === 1 ? click(now, cells[0]) : drag(now, ...cells)
    }, state)
  const clearAll = (state: State) =>
    Array.from({ length: CELLS }, (_, cell) => cell).reduce(remove, state)
  /** Waits for some parts, for at most as long as they should need. */
  const paint = (state: State, ...parts: readonly number[]) => {
    const most = Math.max(...parts.map((part) => PARTS[part].amount))
    let now = state
    for (let i = 0; i < 2 * most * PUMP_STEPS; i += 1) {
      if (parts.every((part) => isPainted(now.factory, part))) break
      now = play(now, {})
    }
    return now
  }

  it("can be painted, by hand and from nothing", () => {
    const firstFive = build(
      begin(1),
      // The sky, right out of the lake.
      [
        [4, 1],
        [20, 1],
      ],
      // The leaves.
      [[12, 4]],
      [
        [5, 2],
        [12, 2],
        [12, 4],
      ],
      [
        [6, 7],
        [12, 7],
        [12, 4],
      ],
      [
        [12, 4],
        [20, 4],
      ],
      // The hill.
      [[15, 7]],
      [
        [7, 8],
        [15, 8],
        [15, 7],
      ],
      [
        [5, 7],
        [5, 5],
        [14, 5],
        [14, 7],
        [15, 7],
      ],
      [
        [4, 3],
        [15, 3],
        [15, 7],
      ],
      [
        [15, 7],
        [18, 7],
        [18, 6],
        [20, 6],
      ],
      // The trunk.
      [[16, 10]],
      [
        [7, 9],
        [16, 9],
        [16, 10],
      ],
      [
        [4, 13],
        [16, 13],
        [16, 10],
      ],
      [
        [2, 3],
        [2, 11],
        [15, 11],
        [15, 10],
        [16, 10],
      ],
      [
        [16, 10],
        [18, 10],
        [18, 9],
        [20, 9],
      ],
      // The walls: purple, and red once more.
      [[9, 14]],
      [
        [1, 3],
        [1, 12],
        [9, 12],
        [9, 14],
      ],
      [
        [5, 14],
        [9, 14],
      ],
      [[18, 13]],
      [
        [9, 14],
        [18, 14],
        [18, 13],
      ],
      [
        [4, 15],
        [17, 15],
        [17, 13],
        [18, 13],
      ],
      [
        [18, 13],
        [18, 12],
        [20, 12],
      ],
    )
    const five = paint(firstFive, 0, 1, 2, 3, 4)
    expect(
      five.factory.parts.map((_, i) => isPainted(five.factory, i)),
    ).toEqual(PARTS.map((_, part) => part < 5))
    expect(outcome(five)).toBeNull()

    const roof = build(
      clearAll(five),
      // Brown, and then red and yellow into it.
      [[10, 8]],
      [
        [5, 2],
        [10, 2],
        [10, 8],
      ],
      [
        [7, 8],
        [10, 8],
      ],
      [
        [5, 14],
        [10, 14],
        [10, 8],
      ],
      [[15, 8]],
      [
        [10, 8],
        [15, 8],
      ],
      [
        [5, 7],
        [5, 5],
        [15, 5],
        [15, 8],
      ],
      [
        [4, 15],
        [15, 15],
        [15, 8],
      ],
      [
        [15, 8],
        [18, 8],
        [18, 15],
        [20, 15],
      ],
    )
    expect(outcome(paint(roof, 5))).toContain("Painted")
  })
})
