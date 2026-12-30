import type { Graphics } from "pixi.js"

/**
 * All places are this wide, and go this far up and down from the floor at y 0. What
 * is painted beyond it isn't kept.
 */
export const WIDE = 1700
export const HIGH = 700
export const DEEP = 160

/** Where a fight happens. The rules know nothing of it. */
export type Place = Readonly<{
  /** All that never moves. It is painted only once. */
  paint: (g: Graphics) => void
  /** What moves a little, for as long as one looks. */
  stir: (g: Graphics, clock: number) => void
}>

/** Bands of colour from the top down, each a little nearer to the last. */
export const paintSky = (g: Graphics, colors: readonly string[]) => {
  const high = HIGH / colors.length
  colors.forEach((color, i) => {
    g.rect(-WIDE / 2, -HIGH + i * high, WIDE, high + 1).fill(color)
  })
}

/** Rolling ground from one side to the other, up to about `high`. */
export const paintHills = (
  g: Graphics,
  high: number,
  waves: number,
  from: number,
  color: string,
) => {
  const points = [-WIDE / 2, 4]
  for (let x = -WIDE / 2; x <= WIDE / 2; x += 20) {
    const wave = Math.sin(x / waves + from) + Math.sin(x / waves / 2.3 + from)
    points.push(x, -high - wave * high * 0.22)
  }
  points.push(WIDE / 2, 4)
  g.poly(points).fill(color)
}

/** Light around something, from the faintest ring to the brightest. */
export const paintGlow = (
  g: Graphics,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number,
) => {
  for (let i = 0; i < 14; i += 1) {
    g.circle(x, y, size * (1 - i / 14)).fill({ color, alpha })
  }
}

export const drawFlame = (
  g: Graphics,
  x: number,
  y: number,
  size: number,
  clock: number,
  [outer, inner]: readonly [string, string],
) => {
  const flicker =
    Math.sin(clock * 0.21 + x) * 3 + Math.sin(clock * 0.37 + x * 2) * 2
  const at = (across: number, down: number) =>
    [x + across * size, y + down * size] as const
  g.moveTo(...at(-10, 0))
    .quadraticCurveTo(...at(-14, -18), ...at(flicker, -34 - flicker))
    .quadraticCurveTo(...at(14, -18), ...at(10, 0))
    .fill(outer)
    .ellipse(x, y - 8 * size, 5 * size, (8 + flicker / 2) * size)
    .fill(inner)
}
