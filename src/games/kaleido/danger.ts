import type { Graphics } from "pixi.js"
import { angleOf, pointAt } from "./polar"
import { ORBIT, SECTOR } from "./sim/circle"
import { CUT, depthOf, pointsAt, type Shape } from "./sim/shapes"

const DARK = "#07060c"
/** The facets of a stone: to the left and right, before and behind. */
const FACETS = ["#ffb13d", "#ff8a1c", "#ff9a28", "#f4600c"] as const
/** Shapes grow out of nothing here, as far out as the screen is high. */
const BEGINS = 480
const GROWN = 410
/** What can't hit any more shrinks away over this distance. */
const SHRINKS = 34

type Drawing = Readonly<{
  /** In steps. It may be between two of them. */
  time: number
  /** Only what is solid can hit. The rest is an outline, as with the selves. */
  isReal: boolean
  /** Whether it is the one that ended the run. */
  hasHit: boolean
}>

type Row = Readonly<{
  from: number
  to: number
  cut: number
  /** How much of its size it has, from 0 to 1. */
  grown: number
}>

const drawStone = (
  graphics: Graphics,
  angle: number,
  { from, to, cut, grown }: Row,
  { isReal, hasHit }: Drawing,
) => {
  const half = (angleOf(SECTOR) / 2) * grown
  const middle = (from + to) / 2
  const long = ((to - from) / 2) * grown
  const [near, far] = [middle - long, middle + long]
  const side = Math.min(cut * grown, long)
  const at = (along: number, radius: number) =>
    pointAt(angle + along * half, radius)
  const tips = { near: at(0, near), far: at(0, far), heart: at(0, middle) }
  const sides = [-1, 1].map((along) => ({
    near: at(along, near + side),
    far: at(along, far - side),
    heart: at(along, middle),
  }))
  const [left, right] = sides
  const outline = [
    tips.near,
    right.near,
    right.far,
    tips.far,
    left.far,
    left.near,
  ]
  if (!isReal) {
    graphics
      .poly(outline)
      .stroke({ width: 5, color: DARK, alpha: 0.6 })
      .poly(outline)
      .stroke({ width: 1.5, color: FACETS[1], alpha: 0.8 })
    return
  }
  graphics.poly(outline).stroke({
    width: hasHit ? 13 : 8,
    color: hasHit ? "#ffffff" : DARK,
    join: "round",
  })
  for (const [i, { near: front, far: back, heart }] of sides.entries()) {
    graphics
      .poly([tips.near, front, heart, tips.heart])
      .fill(FACETS[i])
      .poly([tips.heart, heart, back, tips.far])
      .fill(FACETS[2 + i])
  }
}

/** Draws a shape as a row of cut stones, or as several rows if it lasts. */
export const drawShape = (
  graphics: Graphics,
  shape: Shape,
  drawing: Drawing,
) => {
  const tip = pointsAt(shape, drawing.time)
  if (tip > BEGINS) return
  // Far out, stones are longer, as they are wider there too. On the circle, they
  // are just what hits.
  const larger = Math.max(1, 1 + 0.5 * (tip / ORBIT - 1))
  const end = tip + depthOf(shape) + (larger - 1) * 2 * CUT
  const rows = Math.max(1, Math.round((end - tip) / 50))
  const long = (end - tip) / rows
  for (let row = rows - 1; row >= 0; row -= 1) {
    const from = tip + row * long
    const to = from + long
    const grown = Math.min(
      1,
      (BEGINS - tip) / (BEGINS - GROWN),
      1 - (ORBIT - 8 - to) / SHRINKS,
    )
    if (grown <= 0.02) continue
    // One that lasts has no gaps along it that could look like a way through.
    const cut = CUT * larger * (rows > 1 ? 0.4 : 1)
    for (let i = 0; i < shape.stones; i += 1) {
      const place = shape.place + (i + 0.5 - shape.stones / 2) * SECTOR
      drawStone(graphics, angleOf(place), { from, to, cut, grown }, drawing)
    }
  }
}
