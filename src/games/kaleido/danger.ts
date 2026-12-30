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

/** Draws a shape as a row of cut stones. */
export const drawShape = (
  graphics: Graphics,
  shape: Shape,
  { time, alpha: wanted, hasHit }: Drawing,
) => {
  const tip = pointsAt(shape, time)
  // Far out, stones are as much longer as they are wider. On the circle, they are
  // just what hits.
  const larger = Math.max(1, tip / ORBIT)
  const cut = CUT * larger
  const end = tip + depthOf(shape) + (larger - 1) * 2 * CUT
  if (tip > SEEN_FROM || end < GONE) return
  const isSpent = end < ORBIT - 8
  const near = Math.max(tip, GONE)
  const far = Math.max(near + 2, end)
  const alpha =
    wanted *
    Math.min(1, (SEEN_FROM - tip) / (SEEN_FROM - FULL_FROM)) *
    (isSpent ? 0.3 : 1)

  const angle = angleOf(shape.place)
  const wide = angleOf(SECTOR)
  const from = angle - (shape.stones * wide) / 2
  const front: Point[] = []
  const back: Point[] = []
  const middles: Point[] = []
  for (let i = 0; i <= shape.stones * 2; i += 1) {
    const at = from + (i / 2) * wide
    const isPoint = i % 2 === 1
    front.push(pointAt(at, isPoint ? near : near + cut))
    back.push(pointAt(at, isPoint ? far : Math.max(near + cut, far - cut)))
    middles.push(pointAt(at, (near + far) / 2))
  }
  graphics.poly([...front, ...back.toReversed()]).stroke({
    width: hasHit ? 14 : 9,
    color: hasHit ? "#ffffff" : DARK,
    alpha,
    join: "round",
  })
  for (let i = 0; i < shape.stones * 2; i += 1) {
    const side = i % 2
    graphics
      .poly([front[i], front[i + 1], middles[i + 1], middles[i]])
      .fill({ color: FACETS[side], alpha })
      .poly([middles[i], middles[i + 1], back[i + 1], back[i]])
      .fill({ color: FACETS[2 + side], alpha })
  }
}
