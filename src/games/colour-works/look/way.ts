import type { Vector } from "@/src/sim/input"
import type { Factory } from "../sim/factory"
import {
  CELL,
  isInlet,
  neighbour,
  opposite,
  wayTo,
  type Side,
} from "../sim/ground"

const HALF = CELL / 2
const angleTo = ({ x, y }: Vector) => Math.atan2(y, x)
export const angleOf = (side: Side): number => angleTo(wayTo(side))

/**
 * The way over a cell, `share` of it done: where that is, from the middle of the
 * cell, and at what angle it goes on. A corner is a quarter of a circle.
 */
export const alongWay = (from: Side, to: Side, share: number) => {
  const start = wayTo(from)
  const end = wayTo(to)
  // Before the cell it is still in the last one, on a straight line to this.
  if (share < 0 || to === opposite(from)) {
    const far = HALF * (1 - 2 * share)
    return {
      x: start.x * far,
      y: start.y * far,
      angle: angleOf(opposite(from)),
    }
  }
  const turned = (share * Math.PI) / 2
  const [cos, sin] = [Math.cos(turned), Math.sin(turned)]
  return {
    x: HALF * (start.x * (1 - sin) + end.x * (1 - cos)),
    y: HALF * (start.y * (1 - sin) + end.y * (1 - cos)),
    angle: angleTo({
      x: end.x * sin - start.x * cos,
      y: end.y * sin - start.y * cos,
    }),
  }
}

/** Whether what leaves a cell by a side has nothing there to take it. */
export const leadsNowhere = (
  things: Factory["things"],
  cell: number,
  to: Side,
): boolean => {
  const next = neighbour(cell, to)
  return next === null || (!things[next] && !isInlet(next))
}
