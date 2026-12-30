import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { FLOOR, PLATFORMS } from "../sim/arena"
import { COLORS } from "./colors"

/** It is drawn wider than the field, so that no edge shows as it shakes. */
const MARGIN = 60
const WIDE = FIELD.width + 2 * MARGIN
const WINDOW = { x: FIELD.width * 0.76, y: 215, reach: 92 } as const

const drawGear = (reach: number, teeth: number) => {
  // A ring with spokes: the wall is seen in between.
  const gear = new Graphics()
    .circle(0, 0, reach)
    .fill(COLORS.wallLight)
    .circle(0, 0, reach * 0.74)
    .cut()
  for (let i = 0; i < teeth; i += 1) {
    const angle = (i / teeth) * Math.PI * 2
    const width = (reach * Math.PI) / teeth / 2
    const corner = (out: number, side: number) => ({
      x: Math.cos(angle) * out - Math.sin(angle) * side,
      y: Math.sin(angle) * out + Math.cos(angle) * side,
    })
    gear
      .poly([
        corner(reach - 6, -width),
        corner(reach + 24, -width * 0.7),
        corner(reach + 24, width * 0.7),
        corner(reach - 6, width),
      ])
      .fill(COLORS.wallLight)
  }
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI
    const x = Math.cos(angle) * reach * 0.78
    const y = Math.sin(angle) * reach * 0.78
    gear
      .moveTo(-x, -y)
      .lineTo(x, y)
      .stroke({ color: COLORS.wallLight, width: reach * 0.13 })
  }
  return gear.circle(0, 0, reach * 0.2).fill(COLORS.wallLight)
}

const drawBricks = () => {
  const bricks = new Graphics()
  for (let i = 0; i < 46; i += 1) {
    const row = (i * 7) % 15
    const x = ((i * 397) % 1300) - 20 + (row % 2) * 38
    bricks.roundRect(x, 30 + row * 40, 70, 32, 4).fill(COLORS.wallDark)
  }
  return bricks
}

/** A round window with the moon in it. */
const drawWindow = () => {
  const { x, y, reach } = WINDOW
  return new Graphics()
    .circle(x, y, reach + 14)
    .fill(COLORS.wallDark)
    .circle(x, y, reach)
    .fill(COLORS.sky)
    .circle(x + 22, y - 16, 34)
    .fill(COLORS.moon)
    .circle(x + 36, y - 26, 30)
    .fill(COLORS.sky)
    .moveTo(x, y - reach)
    .lineTo(x, y + reach)
    .moveTo(x - reach, y)
    .lineTo(x + reach, y)
    .stroke({ color: COLORS.wallDark, width: 9 })
}

const drawMoonlight = () => {
  const { x, y, reach } = WINDOW
  return new Graphics()
    .poly([
      { x: x - reach * 0.7, y: y - reach * 0.7 },
      { x: x + reach * 0.7, y: y + reach * 0.7 },
      { x: x - 330, y: FLOOR },
      { x: x - 690, y: FLOOR },
    ])
    .fill({ color: COLORS.moon, alpha: 0.05 })
}

const drawFront = () => {
  const front = new Graphics()
  for (const { x, y, width } of PLATFORMS) {
    for (const rope of [x + 16, x + width - 16]) {
      front
        .moveTo(rope, -MARGIN)
        .lineTo(rope, y + 4)
        .stroke({ color: COLORS.woodDark, width: 4 })
        .circle(rope, y + 5, 7)
        .fill(COLORS.woodDark)
    }
    front
      .roundRect(x - 3, y - 1, width + 6, 24, 5)
      .fill(COLORS.outline)
      .roundRect(x, y, width, 18, 4)
      .fill(COLORS.woodDark)
      .roundRect(x, y, width, 9, 4)
      .fill(COLORS.wood)
  }
  front
    .rect(-MARGIN, FLOOR, WIDE, 200)
    .fill(COLORS.floor)
    .rect(-MARGIN, FLOOR, WIDE, 6)
    .fill(COLORS.floorTop)
  for (let i = -1; i < 14; i += 1) {
    front
      .moveTo(i * 100 + 40, FLOOR + 6)
      .lineTo(i * 100 + 30, FLOOR + 140)
      .stroke({ color: COLORS.floorDark, width: 3 })
  }
  return front
}

/** From a fire below, which is lit once the boss is angry. */
const drawGlow = () => {
  const glow = new Graphics()
  for (let i = 0; i < 9; i += 1) {
    const height = 640 - i * 62
    glow
      .rect(-MARGIN, FLOOR - height, WIDE, height)
      .fill({ color: COLORS.danger, alpha: 0.032 })
  }
  return glow
}

/** An old mill, seen from the side. What is only behind stays dim. */
export const createArena = () => {
  const view = new Container()
  const wall = new Graphics()
    .rect(-MARGIN, -MARGIN, WIDE, FLOOR + 2 * MARGIN)
    .fill(COLORS.wall)
  const large = drawGear(210, 18)
  large.position.set(FIELD.width * 0.27, 330)
  const small = drawGear(112, 10)
  small.position.set(large.x + 330, 230)
  const glow = drawGlow()
  glow.alpha = 0
  view.addChild(
    wall,
    drawBricks(),
    drawWindow(),
    large,
    small,
    drawMoonlight(),
    glow,
    drawFront(),
  )
  let turn = 0
  let speed = 0
  let heat = 0

  return {
    view,
    /** The mill runs faster once the boss is angry, and stops with it. */
    onStep(isAngry: boolean, isBroken: boolean) {
      speed += ((isBroken ? 0 : isAngry ? 5 : 1) - speed) * 0.03
      turn += speed
      heat += ((isAngry && !isBroken ? 1 : 0) - heat) * 0.04
    },
    draw(alpha: number, time: number) {
      const turned = turn - speed * (1 - alpha)
      large.rotation = turned * 0.0015
      small.rotation = -turned * 0.0027
      glow.alpha = heat * (0.85 + 0.15 * Math.sin(time * 0.13))
    },
  }
}
