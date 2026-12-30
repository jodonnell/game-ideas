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
import { createMeadow, WAVE_SPEED } from "./meadow"
import type { Moment } from "./moment"
import { fade, paintOf } from "./paint"
import { RAINBOW } from "./life"
import { drawStrokes } from "./strokes"

/** The land before any part of the picture is painted, and after each of them. */
const LANDS = [
  0x8f9196, 0x8fa5ad, 0x93b58c, 0x9cc07c, 0xa1c376, 0xa5c876, 0xa9cc78,
]
const SAND = 0xe9dfc4
/** How long a finished part's colour takes to run over all the ground. */
const RING_STEPS = FIELD.width / WAVE_SPEED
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

const middleOf = (points: readonly Vector[]): Vector => ({
  x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
  y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
})

const halfway = (a: Vector, b: Vector): Vector => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
})

/**
 * Makes a line round, as water would: each point goes to between its neighbours,
 * over and over. That pulls it in, so it begins a little further out.
 */
const smooth = (outline: readonly Vector[]): readonly Vector[] => {
  const middle = middleOf(outline)
  const halved = (points: readonly Vector[]) =>
    points.flatMap((a, i) => [a, halfway(a, points[(i + 1) % points.length])])
  const relaxed = (points: readonly Vector[]) =>
    points.map((_, i) =>
      halfway(
        points[(i + points.length - 1) % points.length],
        points[(i + 1) % points.length],
      ),
    )
  let points = halved(outline).map(({ x, y }) => ({
    x: middle.x + (x - middle.x) * 1.06,
    y: middle.y + (y - middle.y) * 1.1,
  }))
  for (let i = 0; i < 4; i += 1) points = [...relaxed(points)]
  for (let i = 0; i < 3; i += 1) points = [...relaxed(halved(points))]
  return points
}

const createLake = (paint: Colour) => {
  const lake = new Container()
  const colour = paintOf(paint)
  const outline = smooth(outlineOf(paint))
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
    .stroke({ width: 20, color: SAND, alpha: 0.35, join: "round" })
    .poly([...line], true)
    .stroke({ width: 11, color: SAND, alpha: 0.7, join: "round" })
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
  const strokes = drawStrokes(COLUMNS * CELL, ROWS * CELL, 420)
  const meadow = createMeadow()
  const ring = new Graphics()
  ground.addChild(land, strokes, dots, meadow.meadow, ring, bench)
  ground.addChild(...lakes.map(({ lake }) => lake))
  const spread = new Graphics()
  ground.addChildAt(spread, 1)
  return {
    ground,
    draw(moment: Moment) {
      const { ages, paints, seconds, sinceEnd } = moment
      for (const lake of lakes) lake.draw(seconds)
      meadow.draw(moment)
      const waves = ages
        .flatMap((age, part) => (age === null ? [] : [{ age, part }]))
        .toSorted((a, b) => b.age - a.age)
      const running = waves.filter(({ age }) => age < RING_STEPS)
      land.tint = LANDS[waves.length - running.length]

      // The paint of a finished part runs over the ground, and wakes it up.
      spread.clear()
      ring.clear()
      running.forEach(({ age, part }, i) => {
        const { x, y } = centreOf(inletOf(part))
        const far = 1 + age * WAVE_SPEED
        const color = paints[part]
        const rest = 1 - age / RING_STEPS
        spread
          .circle(x, y, far)
          .fill(LANDS[waves.length - running.length + i + 1])
        ring
          .circle(x, y, far)
          .stroke({ width: 20 + 50 * rest, color, alpha: 0.3 + 0.5 * rest })
          .circle(x, y, Math.max(1, far - 60))
          .stroke({ width: 9, color, alpha: 0.6 * rest })
      })
      // At the very end a rainbow runs over all the ground.
      if (sinceEnd === null || sinceEnd > 2 * RING_STEPS) return
      const { x, y } = centreOf(inletOf(ages.length - 1))
      RAINBOW.forEach((color, i) => {
        const far = (sinceEnd - 30) * WAVE_SPEED - i * 26
        if (far > 0)
          ring.circle(x, y, far).stroke({ width: 26, color, alpha: 0.8 })
      })
    },
  }
}
