import type { Graphics } from "pixi.js"
import { angleOf, pointAt } from "./polar"
import { TURN } from "./sim/circle"

const REACH = 760
const PIECES = 26

type Crack = Readonly<{
  /** How far it has grown from the rim to the middle, from 0 to 1. */
  grown: number
  /** How far it has turned from a crack into the clean edge of a mirror, 0 to 1. */
  healed: number
  alpha: number
}>

/** How far a crack strays from straight, piece by piece: always the same way. */
const strayAt = (piece: number) =>
  piece === PIECES ? 0 : Math.sin(piece * 12.9898) * 4 * (piece % 2 ? 1 : -1)

const trace = (
  graphics: Graphics,
  mirror: number,
  { grown, healed }: Crack,
) => {
  for (const end of [mirror, mirror + TURN / 2]) {
    const angle = angleOf(end)
    const pieces = PIECES * grown
    for (let i = 0; i <= Math.ceil(pieces); i += 1) {
      const radius = (1 - Math.min(i, pieces) / PIECES) * REACH
      const point = pointAt(angle, radius)
      const stray = strayAt(i) * (1 - healed)
      const x = point.x + Math.cos(angle) * stray
      const y = point.y + Math.sin(angle) * stray
      if (i === 0) graphics.moveTo(x, y)
      else graphics.lineTo(x, y)
    }
  }
}

/** Draws a mirror, which begins as a crack in the glass. */
export const drawCrack = (graphics: Graphics, mirror: number, crack: Crack) => {
  if (crack.grown <= 0 || crack.alpha <= 0) return
  for (const { width, color, alpha } of [
    { width: 9, color: "#07060c", alpha: 0.8 },
    { width: 4, color: "#4f6ea8", alpha: 0.35 + 0.55 * crack.healed },
    { width: 1.5, color: "#93abe0", alpha: 0.9 },
  ]) {
    trace(graphics, mirror, crack)
    graphics.stroke({ width, color, alpha: alpha * crack.alpha, join: "round" })
  }
}
