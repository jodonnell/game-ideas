import { Color, Container, FillGradient, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { FLOOR } from "../sim/arena"
import { COLORS } from "./colors"

/** It is drawn wider than the field, so that no edge shows as it shakes. */
export const MARGIN = 60
export const WIDE = FIELD.width + 2 * MARGIN
/** Below this the beam ends from which all hangs. */
const BEAM = 16

/** A light that fades out all around. */
export const drawHalo = (color: string, alpha: number, reach: number) =>
  new Graphics().circle(0, 0, reach).fill(
    new FillGradient({
      type: "radial",
      colorStops: [
        { offset: 0, color: new Color(color).setAlpha(alpha) },
        { offset: 0.45, color: new Color(color).setAlpha(alpha * 0.35) },
        { offset: 1, color: new Color(color).setAlpha(0) },
      ],
    }),
  )

/** Darker above, where no light comes. */
export const drawShade = () =>
  new Graphics().rect(-MARGIN, -MARGIN, WIDE, 460).fill(
    new FillGradient({
      end: { x: 0, y: 1 },
      colorStops: [
        { offset: 0, color: new Color(COLORS.outline).setAlpha(0.75) },
        { offset: 1, color: new Color(COLORS.outline).setAlpha(0) },
      ],
    }),
  )

/** So far from its ends a platform hangs. */
export const CHAIN_AT = 22

/** From the roof to its end, at (0, 0). */
export const drawChain = (length: number) => {
  const chain = new Graphics()
  for (let y = -MARGIN - length; y < -24; y += 17) {
    chain.roundRect(-4, y, 8, 13, 4)
  }
  return chain
    .stroke({ color: COLORS.outline, width: 4 })
    .poly([-15, 2, 0, -24, 15, 2])
    .stroke({ color: COLORS.outline, width: 6, join: "round" })
}

/** Posts and braces that carry the roof. White, to be tinted. */
export const drawTimber = () => {
  const timber = new Graphics()
  for (const [x, side] of [
    [78, 1],
    [FIELD.width - 78, -1],
  ] as const) {
    timber
      .moveTo(x, 250)
      .lineTo(x + side * 190, 0)
      .stroke({ color: COLORS.white, width: 26 })
      .rect(x - 21, -MARGIN, 42, FLOOR + MARGIN)
      .fill(COLORS.white)
      .roundRect(x - 32, FLOOR - 30, 64, 30, 3)
      .fill(COLORS.white)
  }
  return timber
}

/** One full sack, that stands on the floor at (0, 0). */
const drawSack = (sacks: Graphics, x: number, y: number, size: number) => {
  const at = (px: number, py: number) => [x + px * size, y + py * size] as const
  sacks
    .moveTo(...at(-30, 0))
    .bezierCurveTo(...at(-44, -30), ...at(-30, -56), ...at(-12, -62))
    .lineTo(...at(-17, -76))
    .lineTo(...at(17, -76))
    .lineTo(...at(12, -62))
    .bezierCurveTo(...at(30, -56), ...at(44, -30), ...at(30, 0))
    .closePath()
    .fill(COLORS.white)
    .moveTo(...at(-13, -62))
    .lineTo(...at(13, -62))
    .stroke({ color: COLORS.stoneDark, width: 5 * size, cap: "round" })
    .moveTo(...at(18, -48))
    .quadraticCurveTo(...at(28, -28), ...at(20, -8))
    .stroke({ color: COLORS.stone, width: 6 * size, cap: "round" })
}

/** Sacks of flour along the wall. White, to be tinted. */
export const drawSacks = () => {
  const sacks = new Graphics()
  for (const [x, y, size] of [
    [172, 0, 1.15],
    [250, 0, 1],
    [212, -72, 0.95],
    [1035, 0, 1],
    [1112, 0, 1.2],
  ] as const) {
    drawSack(sacks, x, FLOOR + y, size)
  }
  return sacks
}

/** Where flour runs out of the wall. */
export const SPOUT = { x: 838, y: 356 } as const

/** A wooden spout, and the heap below it. White, to be tinted. */
export const drawSpout = () => {
  const { x, y } = SPOUT
  return new Graphics()
    .poly([x - 46, y - 78, x + 34, y - 78, x + 13, y, x - 13, y])
    .fill(COLORS.white)
    .rect(x - 54, y - 90, 96, 16)
    .fill(COLORS.white)
    .moveTo(x - 92, FLOOR)
    .quadraticCurveTo(x - 30, FLOOR - 16, x, FLOOR - 48)
    .quadraticCurveTo(x + 30, FLOOR - 16, x + 92, FLOOR)
    .closePath()
    .fill(COLORS.white)
}

const LANTERN = { x: 452, y: 196 } as const

/** It hangs from the beam, and swings as something heavy comes down. */
export const createLantern = () => {
  const view = new Container()
  const halo = drawHalo("#ffb45e", 0.5, 230)
  halo.y = LANTERN.y
  const lantern = new Graphics()
    .moveTo(0, -MARGIN)
    .lineTo(0, LANTERN.y - 30)
    .stroke({ color: COLORS.outline, width: 4 })
    .circle(0, LANTERN.y - 30, 9)
    .stroke({ color: COLORS.outline, width: 4 })
    .roundRect(-15, LANTERN.y - 20, 30, 40, 7)
    .fill(COLORS.floorDark)
    .stroke({ color: COLORS.outline, width: 6 })
    .poly([-22, LANTERN.y - 18, 0, LANTERN.y - 32, 22, LANTERN.y - 18])
    .fill(COLORS.outline)
    .rect(-20, LANTERN.y + 17, 40, 8)
    .fill(COLORS.outline)
  const flame = new Graphics()
    .roundRect(-12, LANTERN.y - 17, 24, 34, 5)
    .fill("#ffce86")
  view.addChild(halo, lantern, flame)
  view.x = LANTERN.x
  let swing = 0
  let speed = 0
  return {
    view,
    push(amount: number) {
      speed += 0.03 * amount
    },
    step() {
      speed = (speed - swing * 0.004) * 0.988
      swing += speed
    },
    draw(alpha: number, time: number, out: number) {
      view.rotation =
        swing - speed * (1 - alpha) + Math.sin(time * 0.017) * 0.02
      halo.alpha = 0.88 + 0.08 * Math.sin(time * 0.21) * Math.sin(time * 0.083)
      halo.alpha *= 1 - out
      flame.alpha = 1 - out
    },
  }
}

/** The beam from which the platforms hang. */
export const drawBeam = () =>
  new Graphics()
    .rect(-MARGIN, -MARGIN, WIDE, MARGIN + BEAM)
    .fill(COLORS.wallDark)
    .rect(-MARGIN, BEAM - 5, WIDE, 5)
    .fill(COLORS.outline)

/** A heavy board with iron at its ends, on two chains. */
export const drawPlatform = (width: number) => {
  const platform = new Graphics()
  platform
    .roundRect(-4, -1, width + 8, 35, 6)
    .fill(COLORS.outline)
    .roundRect(0, 3, width, 27, 4)
    .fill(COLORS.woodDark)
    .roundRect(0, 0, width, 12, 4)
    .fill(COLORS.wood)
  // Teeth below, as of a gear laid flat.
  for (let x = 48; x < width - 40; x += 30) {
    platform.roundRect(x, 17, 16, 9, 2).fill(COLORS.outline)
  }
  for (const x of [8, width - 36]) {
    platform
      .rect(x, 0, 28, 31)
      .fill(COLORS.floorDark)
      .rect(x, 0, 28, 5)
      .fill(COLORS.floorTop)
      .circle(x + 14, 18, 4)
      .fill(COLORS.floorTop)
  }
  return platform
}
