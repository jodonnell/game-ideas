import { Container, Graphics } from "pixi.js"
import type { Cue } from "../sim/course"
import { DARK, type Obstacle } from "./obstacle"
import { mixColors } from "./palette"
import { BEAT_WIDTH, CLEARANCE, DANGER, GROUND, MET_AT } from "./place"
import { mix, pulse, ramp, scatter } from "./shapes"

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

/** One of the many behind them, of whom one only sees the shape */
const drawShade = (
  graphics: Graphics,
  x: number,
  y: number,
  size: number,
  flap: number,
) => {
  const tip = flap * 0.7
  const wing = [
    [0.3, -0.85],
    [0.42, -0.35],
    [0.95, -0.5 + tip * 0.6],
    [1.8, tip],
    [1.3, 0.2 + tip * 0.7],
    [0.95, 0.5 + tip * 0.5],
    [0.55, 0.3 + tip * 0.3],
    [0.2, 0.62],
  ]
  graphics.poly([
    ...wing.flatMap(([right, down]) => [x + right * size, y + down * size]),
    ...wing
      .toReversed()
      .flatMap(([right, down]) => [x - right * size, y + down * size]),
  ])
}

/** How fast they come, in beat widths a beat. The runner's speed adds to that. */
const SPEED = 0.55

/** How high above where someone can slide the swarm goes, in all */
const HIGH = 190

/**
 * Somebody has left a window open. All of them want to get out, at head height, and so
 * close together that they are one large thing, which looks the part.
 */
export const createBats = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const swarm = new Graphics()
  const bats = new Graphics()
  container.addChild(swarm, bats)
  const first = MET_AT[index] + 0.22
  const last = cue.until - 0.12
  const long = (last - first) * (1 + SPEED) * BEAT_WIDTH
  const count = Math.max(4, Math.round(long / 74))
  /** Along the lower edge and the upper one, and one in front */
  const all = [
    ...Array.from({ length: count + 1 }, (_, i) => ({
      x: (long * i) / count,
      high: 26,
      size: 27,
    })),
    ...Array.from({ length: count }, (_, i) => ({
      x: (long * (i + 0.5)) / count,
      high: HIGH - 30 * Math.abs((2 * i) / Math.max(1, count - 1) - 1) ** 2,
      size: 24,
    })),
    { x: -16, high: 104, size: 26 },
    { x: long + 14, high: 100, size: 25 },
  ].map((bat, i) => ({ ...bat, salt: scatter(index, i + 80) }))

  /** All the others, around them and above them */
  const shades = Array.from({ length: 3 * count + 6 }, (_, i) => {
    const row = i % 3
    const share = Math.floor(i / 3) / (count + 1)
    return {
      x: long * share + 34 * (scatter(index, i) - 0.5),
      high: [62, 118, HIGH - 24][row] + 26 * (scatter(index, i + 40) - 0.5),
      size: [34, 40, 34][row] * (0.8 + 0.4 * scatter(index, i + 60)),
      salt: scatter(index, i + 120),
    }
  })

  return {
    container,
    draw({ beat, camera, palette }) {
      const dark = mixColors(palette.near, 0x5a3a78, 0.55)
      const color = mixColors(dark, palette.foe, 0.42)
      const light = mixColors(dark, palette.foe, 0.64)
      // They come out of a hole in the roof, and then find their height.
      const settled = ramp(beat, cue.at - 4.4, cue.at - 2.6)
      container.position.set(
        (first + SPEED * (first - beat)) * BEAT_WIDTH - camera,
        GROUND - CLEARANCE - 190 * (1 - settled),
      )
      swarm.clear()
      const mass = mixColors(mixColors(dark, palette.foe, 0.2), DARK, 0.4)
      // Where they are closest, one can't see through.
      swarm.roundRect(6, -HIGH + 44, long - 12, HIGH - 70, 56).fill(mass)
      for (const { x, high, size, salt } of shades) {
        const flap = Math.sin((beat * 2 + salt * 3) * 2 * Math.PI)
        const y = -high + 6 * Math.sin(beat * Math.PI + salt * 9)
        drawShade(swarm, x, y, size, flap)
      }
      swarm.fill(mass)
      for (const { x, high, size, salt } of shades) {
        if (salt < 0.55) continue
        const flap = Math.sin((beat * 2 + salt * 5) * 2 * Math.PI)
        drawShade(swarm, x + 20, -mix(high, HIGH / 2, 0.35), size * 0.6, flap)
      }
      swarm.fill(mixColors(mass, color, 0.4))
      // All of them look the same way, and none of them is pleased.
      const glares = 0.8 + 0.2 * pulse(beat)
      const apart = Math.min(46, long / 7)
      for (const side of [-1, 1]) {
        const x = Math.min(long / 2, 120) + side * apart
        const [wide, low] = [apart * 0.72, -120 + 38 * glares]
        swarm
          .poly([
            x - wide,
            -120 + side * 14,
            x + wide,
            -120 - side * 14,
            x + 0.62 * wide,
            low,
            x - 0.56 * wide,
            low,
          ])
          .fill(palette.glow)
          .circle(x - 0.25 * wide, -97, 7)
          .fill(DARK)
      }
      bats.clear()
      all.forEach(({ x, high, size, salt }, i) => {
        const sway = 7 * Math.sin(beat * Math.PI + salt * 7)
        const flap = Math.sin((beat * 2.5 + salt) * 2 * Math.PI)
        const y = -high - Math.max(0, sway)
        drawBat(bats, x + sway, y, size, flap, i % 3 === 0 ? light : color)
      })
    },
  }
}
