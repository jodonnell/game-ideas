import type { Vector } from "@/src/sim/input"

const CORNERS = 18

/** An eyelid: a piece of a circle, from its top down to a straight edge. */
export const lidShape = (
  { x, y }: Vector,
  reach: number,
  /** How far it is down: 0 is wide open, and 1 shut. */
  down: number,
  tilt: number,
): Vector[] => {
  const edge = Math.asin(Math.max(-1, Math.min(1, 1 - 2 * down)))
  const from = Math.PI + edge
  const to = Math.PI * 2 - edge
  return Array.from({ length: CORNERS + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / CORNERS + tilt
    return { x: x + Math.cos(angle) * reach, y: y + Math.sin(angle) * reach }
  })
}
