import type { Vector } from "@/src/sim/input"
import { BLUE, RED, YELLOW, type Colour } from "./colour"

/** The size of a cell, in units of the field. */
export const CELL = 40

/**
 * What the ground is made of: lakes of `r`ed, `y`ellow and `b`lue, land, and at
 * the right the wall of the picture. A number in it is the inlet of that part.
 */
const MAP = [
  "....................#",
  ".bbbb...............0",
  ".bbbbb..............#",
  "..bbb...............#",
  "....................1",
  "....................#",
  "....................2",
  "....yyy.............#",
  "...yyyyy............#",
  "...yyyyy............3",
  "....................#",
  "....................#",
  "....................4",
  ".rrr................#",
  ".rrrrr..............#",
  "..rrrr..............5",
  "....................#",
]
const KINDS = MAP.join("")
const PAINTS: ReadonlyMap<string, Colour> = new Map([
  ["r", RED],
  ["y", YELLOW],
  ["b", BLUE],
])

export const COLUMNS = MAP[0].length
export const ROWS = MAP.length
/** A cell is a number below this: they are counted row by row. */
export const CELLS = COLUMNS * ROWS

/** In the order in which they turn, clockwise. */
export const SIDES = ["up", "right", "down", "left"] as const
export type Side = (typeof SIDES)[number]

const WAYS: Readonly<Record<Side, Vector>> = {
  up: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
}

/** The way to a side, 1 long. */
export const wayTo = (side: Side): Vector => WAYS[side]

const turn = (side: Side, quarters: number): Side =>
  SIDES[(SIDES.indexOf(side) + quarters) % SIDES.length]
export const clockwise = (side: Side): Side => turn(side, 1)
export const opposite = (side: Side): Side => turn(side, 2)

const cellIn = (column: number, row: number): number | null =>
  column < 0 || row < 0 || column >= COLUMNS || row >= ROWS
    ? null
    : row * COLUMNS + column

export const columnOf = (cell: number): number => cell % COLUMNS
export const rowOf = (cell: number): number => Math.floor(cell / COLUMNS)

/** The cell at a place in the field, if there is one. */
export const cellAt = ({ x, y }: Vector): number | null =>
  cellIn(Math.floor(x / CELL), Math.floor(y / CELL))

const within = (value: number, count: number) =>
  Math.max(0, Math.min(count - 1, Math.floor(value / CELL)))

/** The cell nearest to a place, which may be outside of the ground. */
export const cellNear = ({ x, y }: Vector): number =>
  within(y, ROWS) * COLUMNS + within(x, COLUMNS)

export const centreOf = (cell: number): Vector => ({
  x: (columnOf(cell) + 0.5) * CELL,
  y: (rowOf(cell) + 0.5) * CELL,
})

export const neighbour = (cell: number, side: Side): number | null =>
  cellIn(columnOf(cell) + WAYS[side].x, rowOf(cell) + WAYS[side].y)

export const isLand = (cell: number): boolean => KINDS[cell] === "."

/** The paint of the lake that a cell is part of. */
export const lakeAt = (cell: number): Colour | null =>
  PAINTS.get(KINDS[cell]) ?? null

const LAKES_BESIDE = [...KINDS].map((_, cell) =>
  SIDES.reduce<Colour | null>((found, side) => {
    const next = neighbour(cell, side)
    return found ?? (next === null ? null : lakeAt(next))
  }, null),
)

/** The paint that a pump gets here, or null if no lake is next to it. */
export const lakeBeside = (cell: number): Colour | null => LAKES_BESIDE[cell]

export const middleOfLake = (paint: Colour): Vector => {
  const cells = [...KINDS].flatMap((_, cell) =>
    lakeAt(cell) === paint ? [centreOf(cell)] : [],
  )
  return {
    x: cells.reduce((sum, { x }) => sum + x, 0) / cells.length,
    y: cells.reduce((sum, { y }) => sum + y, 0) / cells.length,
  }
}

/** Where paint goes into a part of the picture. */
export const inletOf = (part: number): number => KINDS.indexOf(`${part}`)

export const isInlet = (cell: number): boolean => /\d/.test(KINDS[cell])
