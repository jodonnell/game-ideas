import { Container, Graphics } from "pixi.js"
import type { Cue } from "../sim/course"
import { DARK, type Obstacle } from "./obstacle"
import { mixColors } from "./palette"
import { BEAT_WIDTH, CLEARANCE, DANGER, GROUND, MET_AT } from "./place"
import { mix, ramp, scatter } from "./shapes"

/** One bat. `flap` goes from -1, with its wings up, to 1. */
export const drawBat = (
  graphics: Graphics,
  x: number,
  y: number,
  size: number,
  flap: number,
  color: number,
) => {
  const at = (right: number, down: number) => [
    x + right * size,
    y + down * size,
  ]
  for (const side of [-1, 1]) {
    const tip = flap * 0.75
    graphics
      .poly([
        ...at(side * 0.2, -0.25),
        ...at(side * 0.85, -0.45 + tip * 0.6),
        ...at(side * 1.75, tip),
        ...at(side * 1.25, 0.12 + tip * 0.75),
        ...at(side * 0.95, 0.45 + tip * 0.5),
        ...at(side * 0.6, 0.2 + tip * 0.3),
        ...at(side * 0.2, 0.4),
      ])
      .fill(color)
      .stroke({ width: 4, color: DARK, join: "round" })
  }
  graphics
    .poly([...at(-0.42, -0.25), ...at(-0.36, -0.9), ...at(-0.02, -0.45)])
    .poly([...at(0.42, -0.25), ...at(0.36, -0.9), ...at(0.02, -0.45)])
    .ellipse(x, y, 0.48 * size, 0.52 * size)
    .fill(color)
    .stroke({ width: 4, color: DARK, join: "round" })
  for (const side of [-1, 1]) {
    graphics
      .circle(x + side * 0.19 * size - 0.05 * size, y - 0.1 * size, 0.15 * size)
      .fill(DANGER)
      .circle(x + side * 0.19 * size - 0.1 * size, y - 0.08 * size, 0.06 * size)
      .fill(DARK)
      .poly([
        ...at(side * 0.2 - 0.09, 0.18),
        ...at(side * 0.2 + 0.09, 0.18),
        ...at(side * 0.2, 0.5),
      ])
      .fill(DANGER)
  }
}

/** How fast they come, in beat widths a beat. The runner's speed adds to that. */
const SPEED = 0.55

/** Somebody has left a window open. All of them want to get out, at head height. */
export const createBats = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const graphics = new Graphics()
  container.addChild(graphics)
  const first = MET_AT[index] + 0.22
  const last = cue.until - 0.12
  const rows = 4
  const count = Math.max(8, Math.round((last - first) * 9))
  const bats = Array.from({ length: count }, (_, i) => ({
    // When it is above the runner
    at: mix(first, last, i / (count - 1)),
    // The lowest row has no gaps, so that it is clear where it is safe.
    high: 34 + (i % rows) * 62 + 22 * scatter(index, i),
    size: 25 + 9 * scatter(index, i + 40),
    salt: scatter(index, i + 80),
  }))

  return {
    container,
    draw({ beat, camera, palette }) {
      container.x = -camera
      const dark = mixColors(palette.near, 0x5a3a78, 0.55)
      const color = mixColors(dark, palette.foe, 0.42)
      const light = mixColors(dark, palette.foe, 0.64)
      graphics.clear()
      // They come out of a hole in the roof, and then find their height.
      const settled = ramp(beat, cue.at - 4.4, cue.at - 2.6)
      bats.forEach(({ at, high, size, salt }, i) => {
        const x = (at + SPEED * (at - beat)) * BEAT_WIDTH
        const sway = 13 * Math.sin(beat * Math.PI + salt * 7)
        const y =
          GROUND - CLEARANCE - high - Math.max(0, sway) - 190 * (1 - settled)
        const flap = Math.sin((beat * 2.5 + salt) * 2 * Math.PI)
        drawBat(graphics, x, y, size, flap, i % 3 === 0 ? light : color)
      })
    },
  }
}
