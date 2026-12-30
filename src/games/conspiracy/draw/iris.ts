import type { Graphics } from "pixi.js"

/** Larger than the screen, wherever the hole in it is */
const FAR = 2000

/** So large that all of the screen can be seen through it */
export const WIDE_OPEN = 1150

/** Darkness with a round hole, that closes on someone as in an old cartoon */
export const drawIris = (
  graphics: Graphics,
  { x, y }: Readonly<{ x: number; y: number }>,
  radius: number,
) => {
  graphics
    .clear()
    .rect(-FAR, -FAR, 3 * FAR, 3 * FAR)
    .fill("#07050a")
  if (radius > 1) graphics.circle(x, y, radius).cut()
}
