import { Color, type Graphics } from "pixi.js"
import { angleOf, pointAt } from "./polar"
import { ORBIT, SECTOR } from "./sim/circle"
import { CUT, DEPTH, pointsAt, type Shape } from "./sim/shapes"

const DARK = "#07060c"
/** The facets of a stone: to the left and right, before and behind. */
const NEAR = ["#ffb13d", "#ff8a1c", "#ff9a28", "#f4600c"]
const FAR = ["#d96a12", "#c24a08", "#cc5a0c", "#a83404"]
/** Far out they are darker, so that the next row to come is the one to look at. */
const SHADES = 12
const FACETS = Array.from({ length: SHADES }, (_, shade) =>
  NEAR.map((near, i) => {
    const [from, to] = [new Color(near).toArray(), new Color(FAR[i]).toArray()]
    const part = shade / (SHADES - 1)
    return new Color(from.map((each, j) => each + (to[j] - each) * part))
  }),
)
/** How far from the circle a stone still has its full light, and has none more. */
const LIT = { near: 15, far: 130 }
const facetsAt = (radius: number) => {
  const part = (radius - ORBIT - LIT.near) / (LIT.far - LIT.near)
  return FACETS[Math.round(Math.max(0, Math.min(1, part)) * (SHADES - 1))]
}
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
      .stroke({ width: 1.5, color: NEAR[1], alpha: 0.8 })
    return
  }
  graphics.poly(outline).stroke({
    width: hasHit ? 13 : 8,
    color: hasHit ? "#ffffff" : DARK,
    join: "round",
  })
  const facets = facetsAt(from)
  for (const [i, { near: front, far: back, heart }] of sides.entries()) {
    graphics
      .poly([tips.near, front, heart, tips.heart])
      .fill(facets[i])
      .poly([tips.heart, heart, back, tips.far])
      .fill(facets[2 + i])
  }
}

/** Draws a shape as a row of cut stones. */
export const drawShape = (
  graphics: Graphics,
  shape: Shape,
  drawing: Drawing,
) => {
  const from = pointsAt(shape, drawing.time)
  if (from > BEGINS) return
  // Far out, stones are longer, as they are wider there too. On the circle, they
  // are just what hits.
  const larger = Math.max(1, 1 + 0.5 * (from / ORBIT - 1))
  const to = from + DEPTH + (larger - 1) * 2 * CUT
  const grown = Math.min(
    1,
    (BEGINS - from) / (BEGINS - GROWN),
    1 - (ORBIT - 8 - to) / SHRINKS,
  )
  if (grown <= 0.02) return
  const row = { from, to, cut: CUT * larger, grown }
  for (let i = 0; i < shape.stones; i += 1) {
    const place = shape.place + (i + 0.5 - shape.stones / 2) * SECTOR
    drawStone(graphics, angleOf(place), row, drawing)
  }
}

/** For how many steps before it arrives a row shows on the circle where it will hit. */
const AIMS = 34

/** Lights the parts of the circle that the next stones will hit, more as they near. */
export const drawTargets = (
  graphics: Graphics,
  shapes: readonly Shape[],
  time: number,
) => {
  for (const { place, stones, arrives } of shapes) {
    const near = 1 - (arrives - time) / AIMS
    if (near <= 0 || near > 1) continue
    const half = (stones * SECTOR) / 2
    const [from, to] = [angleOf(place - half), angleOf(place + half)]
    const start = pointAt(from, ORBIT)
    graphics
      .moveTo(start.x, start.y)
      .arc(0, 0, ORBIT, from - Math.PI / 2, to - Math.PI / 2)
      .stroke({ width: 2 + 3 * near, color: NEAR[1], alpha: 0.9 * near })
  }
}
