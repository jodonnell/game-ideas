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
import { BLUE, type Colour } from "../sim/colour"
import type { Things } from "../sim/factory"
import { createMeadow, WAVE_SPEED } from "./meadow"
import { createMist, softLight } from "./mist"
import { asleepAt, ease, type Moment } from "./moment"
import { fade, paintOf } from "./paint"
import { RAINBOW } from "./life"
import { drawStrokes } from "./strokes"

/** The land before any part of the picture is painted, and after each of them. */
const LANDS = [
  0x6c727f, 0x7893a3, 0x86ab86, 0x97bb7b, 0xa1c376, 0xa5c876, 0xa9cc78,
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
  // It lights up the land around it, and sparks of it rise into the air.
  const glow = new Graphics(softLight)
  glow.tint = colour
  glow.blendMode = "add"
  const sparks = Array.from({ length: 7 }, () => {
    const spark = new Graphics(softLight)
    spark.tint = fade(colour, 0xffffff, 0.45)
    spark.blendMode = "add"
    return spark
  })
  lake.position.copyFrom(middle)
  lake.addChild(glow, shore, deep, shallow, ...ripples, shine, ...sparks)
  let bright = 0.35
  return {
    lake,
    /** Lets rings spread over it. It shines less while another one is meant. */
    draw(moment: Moment, isMeant: boolean) {
      const { seconds } = moment
      const asleep = asleepAt(moment)
      bright = ease(bright, isMeant ? 1 : 0.35, 0.04, moment)
      const breath = Math.sin(seconds * 0.9 + middle.y)
      glow.scale.set(2.5 + breath * 0.12, 2 + breath * 0.1)
      glow.alpha = 0.12 + asleep * (0.5 + breath * 0.07) * bright
      sparks.forEach((spark, i) => {
        const age = (seconds / (5 + (i % 3)) + i * 0.618) % 1
        spark.position.set(
          Math.cos(i * 2.4) * 80 + Math.sin(seconds * 0.8 + i * 2) * 9,
          Math.sin(i * 2.4) * 40 + 10 - age * 95,
        )
        spark.scale.set(0.075 - age * 0.03)
        spark.alpha = Math.sin(age * Math.PI) * (0.35 + 0.65 * asleep)
      })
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
  for (let cell = 0; cell < CELLS; cell += 1) {
    const { x, y } = centreOf(cell)
    if (isLand(cell)) dots.circle(x, y, 1.8)
  }
  dots.fill({ color: 0xffffff, alpha: 0.2 })
  const lakes = paints.map(createLake)
  // The sky, which is painted first, wants it as it is.
  const first = paints.indexOf(BLUE)
  const strokes = drawStrokes(COLUMNS * CELL, ROWS * CELL, 420)
  const meadow = createMeadow()
  const mist = createMist()
  const ring = new Graphics()
  ground.addChild(land, mist.mist, strokes, dots, meadow.meadow, ring)
  ground.addChild(...lakes.map(({ lake }) => lake), bench)
  const spread = new Graphics()
  ground.addChildAt(spread, 1)
  return {
    ground,
    draw(things: Things, moment: Moment) {
      const { ages, paints, sinceEnd } = moment
      mist.draw(moment)
      const isEmpty = things.every((thing) => thing === null)
      lakes.forEach((lake, i) => {
        lake.draw(moment, !isEmpty || i === first)
      })
      meadow.draw(things, moment)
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
