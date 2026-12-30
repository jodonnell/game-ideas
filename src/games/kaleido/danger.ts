import type { Graphics } from "pixi.js"
import { angleOf, type Point, pointAt } from "./polar"
import { ORBIT, SECTOR } from "./sim/circle"
import { CUT, depthOf, pointsAt, type Shape } from "./sim/shapes"

const DARK = "#07060c"
/** The facets of a stone: to the left and right, before and behind. */
const FACETS = ["#ffb13d", "#ff8a1c", "#ff9a28", "#f4600c"] as const
const SEEN_FROM = 480
const FULL_FROM = 400
/** Nearer to the middle than this, there is nothing left of a shape. */
const GONE = 26

type Drawing = Readonly<{
  /** In steps. It may be between two of them. */
  time: number
  alpha: number
  /** Whether it is the one that ended the run. */
  hasHit: boolean
}>

/** One row of stones, from one distance to another. */
const drawRow = (
  graphics: Graphics,
  { place, stones }: Shape,
  {
    from,
    to,
    cut,
    alpha,
  }: Readonly<Record<"from" | "to" | "cut" | "alpha", number>>,
  outline: string,
) => {
  const wide = angleOf(SECTOR)
  const start = angleOf(place) - (stones * wide) / 2
  const front: Point[] = []
  const back: Point[] = []
  const middles: Point[] = []
  for (let i = 0; i <= stones * 2; i += 1) {
    const angle = start + (i / 2) * wide
    const isPoint = i % 2 === 1
    front.push(pointAt(angle, isPoint ? from : from + cut))
    back.push(pointAt(angle, isPoint ? to : Math.max(from + cut, to - cut)))
    middles.push(pointAt(angle, (from + to) / 2))
  }
  graphics.poly([...front, ...back.toReversed()]).stroke({
    width: outline === DARK ? 9 : 14,
    color: outline,
    alpha,
    join: "round",
  })
  for (let i = 0; i < stones * 2; i += 1) {
    const side = i % 2
    graphics
      .poly([front[i], front[i + 1], middles[i + 1], middles[i]])
      .fill({ color: FACETS[side], alpha })
      .poly([middles[i], middles[i + 1], back[i + 1], back[i]])
      .fill({ color: FACETS[2 + side], alpha })
  }
}

/** Draws a shape as a row of cut stones, or as several rows if it lasts. */
export const drawShape = (
  graphics: Graphics,
  shape: Shape,
  { time, alpha: wanted, hasHit }: Drawing,
) => {
  const tip = pointsAt(shape, time)
  // Far out, stones are longer, as they are wider there too. On the circle, they
  // are just what hits.
  const larger = Math.max(1, 1 + 0.5 * (tip / ORBIT - 1))
  const end = tip + depthOf(shape) + (larger - 1) * 2 * CUT
  if (tip > SEEN_FROM || end < GONE) return
  const isSpent = end < ORBIT - 8
  const alpha =
    wanted *
    Math.min(1, (SEEN_FROM - tip) / (SEEN_FROM - FULL_FROM)) *
    (isSpent ? 0.3 : 1)
  const rows = Math.max(1, Math.round((end - tip) / 50))
  const long = (end - tip) / rows
  for (let row = rows - 1; row >= 0; row -= 1) {
    const from = Math.max(GONE, tip + row * long)
    const to = Math.max(from + 2, tip + (row + 1) * long)
    if (to <= GONE + 2) continue
    // One that lasts has no gaps along it that could look like a way through.
    const cut = CUT * larger * (rows > 1 ? 0.4 : 1)
    const drawn = { from, to, cut, alpha }
    drawRow(graphics, shape, drawn, hasHit ? "#ffffff" : DARK)
  }
}
