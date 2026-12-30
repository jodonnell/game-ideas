import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import {
  CELL,
  CELLS,
  centreOf,
  columnOf,
  COLUMNS,
  inletOf,
  isLand,
  lakeAt,
  neighbour,
  rowOf,
  ROWS,
  SIDES,
  type Side,
} from "../sim/ground"
import type { Colour } from "../sim/colour"
import { PARTS } from "../sim/picture"
import { createMeadow, WAVE_SPEED } from "./meadow"
import { ease, type Moment } from "./moment"
import { fade, paintOf } from "./paint"

const LAND = 0x8f9196
const AWAKE = 0x95ab84
const SHORE = 0x000000
/** How long a finished part's colour takes to run over all the ground. */
const RING_STEPS = (FIELD.width * 0.8) / WAVE_SPEED
const BENCH = 0x2a2a30

const corner = (column: number, row: number): Vector => ({
  x: column * CELL,
  y: row * CELL,
})

/** One side of a cell, clockwise around it. */
const edgeOf = (cell: number, side: Side): readonly [Vector, Vector] => {
  const [column, row] = [columnOf(cell), rowOf(cell)]
  const corners = [
    corner(column, row),
    corner(column + 1, row),
    corner(column + 1, row + 1),
    corner(column, row + 1),
  ]
  const i = SIDES.indexOf(side)
  return [corners[i], corners[(i + 1) % 4]]
}

/** The line around a lake, along the edges of its cells. */
const outlineOf = (paint: Colour): readonly Vector[] => {
  const edges = Array.from({ length: CELLS }, (_, cell) => cell)
    .filter((cell) => lakeAt(cell) === paint)
    .flatMap((cell) =>
      SIDES.filter((side) => lakeAt(neighbour(cell, side) ?? -1) !== paint).map(
        (side) => edgeOf(cell, side),
      ),
    )
  const key = ({ x, y }: Vector) => `${x} ${y}`
  const from = new Map(edges.map(([start, end]) => [key(start), end]))
  const outline: Vector[] = []
  for (
    let at: Vector | undefined = edges[0]?.[0];
    at && outline.length < edges.length;
    at = from.get(key(at))
  ) {
    outline.push(at)
  }
  return outline
}

/** Cuts the corners off a line, again and again, until it is a smooth one. */
const smooth = (
  outline: readonly Vector[],
  times: number,
): readonly Vector[] =>
  times === 0
    ? outline
    : smooth(
        outline.flatMap((a, i) => {
          const b = outline[(i + 1) % outline.length]
          return [0.25, 0.75].map((share) => ({
            x: a.x + (b.x - a.x) * share,
            y: a.y + (b.y - a.y) * share,
          }))
        }),
        times - 1,
      )

const middleOf = (points: readonly Vector[]): Vector => ({
  x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
  y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
})

const createLake = (paint: Colour) => {
  const lake = new Container()
  const colour = paintOf(paint)
  const outline = smooth(outlineOf(paint), 3)
  const middle = middleOf(outline)
  const line = outline.map(({ x, y }) => ({ x: x - middle.x, y: y - middle.y }))
  const deep = new Graphics()
    .poly([...line], true)
    .fill(fade(colour, 0x000000, 0.18))
  const shallow = new Graphics().poly([...line], true).fill(colour)
  shallow.scale.set(0.93)
  shallow.y = 3
  const shore = new Graphics()
    .poly([...line], true)
    .stroke({ width: 16, color: SHORE, alpha: 0.14, join: "round" })
  const ripples = [0, 1, 2].map(() =>
    new Graphics()
      .ellipse(0, 0, 40, 17)
      .stroke({ width: 2.5, color: fade(colour, 0xffffff, 0.6) }),
  )
  const shine = new Graphics()
    .ellipse(-34, -26, 26, 7)
    .ellipse(6, -31, 7, 4)
    .fill({ color: 0xffffff, alpha: 0.4 })
  lake.position.copyFrom(middle)
  lake.addChild(shore, deep, shallow, ...ripples, shine)
  return {
    lake,
    /** Lets rings spread over it. */
    draw(seconds: number) {
      ripples.forEach((ripple, i) => {
        const turn = seconds / 5 + i / ripples.length + middle.y / 1000
        const age = turn % 1
        const seat = Math.floor(turn) * 2.4 + i * 2.1
        ripple.position.set(Math.cos(seat) * 34, Math.sin(seat) * 14 + 6)
        ripple.scale.set(0.15 + age * 0.75)
        ripple.alpha = Math.sin(age * Math.PI) * 0.5
      })
      shine.x = Math.sin(seconds * 0.7 + middle.y) * 3
    },
  }
}

export const createGround = (paints: readonly Colour[]) => {
  const ground = new Container()
  const land = new Graphics()
    .rect(0, 0, FIELD.width, FIELD.height)
    .fill(0xffffff)
  const bench = new Graphics()
    .rect(0, ROWS * CELL, FIELD.width, FIELD.height)
    .fill(BENCH)
  const dots = new Graphics()
  for (let row = 1; row < ROWS; row += 1) {
    for (let column = 1; column < COLUMNS - 1; column += 1) {
      const cell = row * COLUMNS + column
      const isOpen = [cell, cell - 1, cell - COLUMNS, cell - COLUMNS - 1].every(
        isLand,
      )
      if (isOpen) dots.circle(column * CELL, row * CELL, 1.6)
    }
  }
  dots.fill({ color: 0xffffff, alpha: 0.28 })
  const lakes = paints.map(createLake)
  const meadow = createMeadow()
  const ring = new Graphics()
  ground.addChild(land, dots, meadow.meadow, ring, bench)
  ground.addChild(...lakes.map(({ lake }) => lake))
  let awake = 0
  return {
    ground,
    draw(moment: Moment) {
      const { ages, seconds } = moment
      for (const lake of lakes) lake.draw(seconds)
      meadow.draw(moment)
      const share = ages.filter((age) => age !== null).length / ages.length
      awake = ease(awake, share, 0.02, moment)
      land.tint = fade(LAND, AWAKE, awake)

      ring.clear()
      ages.forEach((age, part) => {
        if (age === null || age > RING_STEPS) return
        const { x, y } = centreOf(inletOf(part))
        ring.circle(x, y, 1 + age * WAVE_SPEED).stroke({
          width: 60,
          color: paintOf(PARTS[part].wants),
          alpha: 0.45 * (1 - age / RING_STEPS),
        })
      })
    },
  }
}
