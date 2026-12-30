import type { Vector } from "@/src/sim/input"
import { CELL, wayTo, type Side } from "../sim/ground"

const HALF = CELL / 2

/** The way over a cell, seen from its middle, `share` of it done. */
export const alongWay = (from: Side, to: Side, share: number): Vector => {
  const start = wayTo(from)
  const end = wayTo(to)
  // Just before the cell it is still in the last one, on a straight line to it.
  if (share < 0) {
    return {
      x: start.x * HALF * (1 - 2 * share),
      y: start.y * HALF * (1 - 2 * share),
    }
  }
  const a = (1 - share) ** 2 * HALF
  const b = share ** 2 * HALF
  return { x: start.x * a + end.x * b, y: start.y * a + end.y * b }
}

export const angleOf = (side: Side): number =>
  Math.atan2(wayTo(side).y, wayTo(side).x)
