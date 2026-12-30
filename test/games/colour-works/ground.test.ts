import { describe, expect, it } from "vitest"
import { BLUE, isClose, RED, YELLOW } from "@/src/games/colour-works/sim/colour"
import {
  CELLS,
  cellAt,
  centreOf,
  inletOf,
  isLand,
  lakeAt,
  lakeBeside,
  neighbour,
  opposite,
  SIDES,
} from "@/src/games/colour-works/sim/ground"
import { PARTS } from "@/src/games/colour-works/sim/picture"

const cells = Array.from({ length: CELLS }, (_, cell) => cell)

describe("the ground", () => {
  it("finds each cell by its middle", () => {
    for (const cell of cells) expect(cellAt(centreOf(cell))).toBe(cell)
  })

  it("has nothing past its edges", () => {
    expect(cellAt({ x: -1, y: 0 })).toBeNull()
    expect(neighbour(0, "up")).toBeNull()
    expect(neighbour(0, "left")).toBeNull()
    expect(neighbour(CELLS - 1, "right")).toBeNull()
    expect(neighbour(CELLS - 1, "down")).toBeNull()
  })

  it("leads back from a neighbour", () => {
    for (const side of SIDES) {
      const cell = cells[Math.floor(CELLS / 2)]
      const next = neighbour(cell, side)
      expect(next).not.toBeNull()
      expect(neighbour(next ?? 0, opposite(side))).toBe(cell)
    }
  })

  it("has a lake of each paint, with land beside it", () => {
    for (const paint of [RED, YELLOW, BLUE]) {
      expect(cells.some((cell) => lakeAt(cell) === paint)).toBe(true)
      expect(
        cells.some((cell) => isLand(cell) && lakeBeside(cell) === paint),
      ).toBe(true)
    }
  })

  it("has no land beside two lakes, so a pump's paint is never in doubt", () => {
    for (const cell of cells.filter(isLand)) {
      const lakes = SIDES.map((side) => neighbour(cell, side))
        .filter((next) => next !== null)
        .map(lakeAt)
        .filter((paint) => paint !== null)
      expect(new Set(lakes).size).toBeLessThan(2)
    }
  })

  it("has an inlet for each part of the picture, with land on its left", () => {
    PARTS.forEach((_, part) => {
      const inlet = inletOf(part)
      expect(isLand(inlet)).toBe(false)
      expect(isLand(neighbour(inlet, "left") ?? inlet)).toBe(true)
    })
  })
})

describe("the picture", () => {
  it("begins with a part that needs no mixing, and has only one of them", () => {
    const pure = PARTS.map(({ wants }) =>
      [RED, YELLOW, BLUE].some((paint) => isClose(wants, paint)),
    )
    expect(pure).toEqual(PARTS.map((_, part) => part === 0))
  })

  it("wants another colour for each part", () => {
    PARTS.forEach((a, i) =>
      PARTS.slice(i + 1).forEach((b) =>
        expect(isClose(a.wants, b.wants)).toBe(false),
      ),
    )
  })
})
