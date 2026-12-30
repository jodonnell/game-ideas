import type { Graphics } from "pixi.js"
import { angleOf, pointAt } from "./polar"
import { TURN } from "./sim/circle"

const REACH = 760
const PIECES = 26

/** How far a crack strays from straight, piece by piece: always the same way. */
const strayAt = (piece: number) =>
  piece === 0 ? 0 : Math.sin(piece * 12.9898) * 4 * (piece % 2 ? 1 : -1)

const trace = (graphics: Graphics, mirror: number, grown: number) => {
  for (const end of [mirror, mirror + TURN / 2]) {
    const angle = angleOf(end)
    graphics.moveTo(0, 0)
    const pieces = PIECES * grown
    for (let i = 1; i <= Math.ceil(pieces); i += 1) {
      const radius = (Math.min(i, pieces) / PIECES) * REACH
      const { x, y } = pointAt(angle, radius)
      const stray = strayAt(i)
      graphics.lineTo(x + Math.cos(angle) * stray, y + Math.sin(angle) * stray)
    }
  }
}

/** Draws a mirror as the crack that it is in the glass, grown from 0 to 1. */
export const drawCrack = (
  graphics: Graphics,
  mirror: number,
  grown: number,
) => {
  if (grown <= 0) return
  trace(graphics, mirror, grown)
  graphics.stroke({ width: 7, color: "#07060c", alpha: 0.75 })
  trace(graphics, mirror, grown)
  graphics.stroke({ width: 2, color: "#a9c4f2", alpha: 0.9 })
}
