import { TURN } from "./sim/circle"

export type Point = { x: number; y: number }

/** Clockwise from the top, in radians. */
export const angleOf = (place: number) => (place / TURN) * 2 * Math.PI

/** Where an angle and a distance from the middle are, as seen from the middle. */
export const pointAt = (angle: number, radius: number): Point => ({
  x: Math.sin(angle) * radius,
  y: -Math.cos(angle) * radius,
})
