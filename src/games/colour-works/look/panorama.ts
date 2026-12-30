import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { BLUE, RED, YELLOW } from "../sim/colour"
import { PARTS } from "../sim/picture"
import { RAINBOW } from "./life"
import type { Moment } from "./moment"
import { fade, paintOf } from "./paint"
import { fillOf, PLACE, WIDTH, type PartId } from "./shapes"
import { drawStrokes } from "./strokes"

/** Steps after the end in which the factory can still be seen at work. */
export const OPENS_AFTER = 270
const OPENING = 150

/** The edges of the field, as seen from the picture. */
const LEFT = -PLACE.x
const TOP = -PLACE.y
const RIGHT = FIELD.width - PLACE.x
const BOTTOM = FIELD.height - PLACE.y

type Paints = Readonly<Record<PartId, number>>

/** A tree like the one in the picture, but small and far away. */
const drawTree = (g: Graphics, paints: Paints, [x, y, size]: Spot) => {
  g.ellipse(x, y, 22 * size, 5 * size)
    .fill({ color: 0x000000, alpha: 0.14 })
    .rect(x - 3.5 * size, y - 34 * size, 7 * size, 35 * size)
    .fill(paints.trunk)
  for (const { lift, tone } of [
    // Its outline first.
    { lift: -1.8, tone: fade(paints.leaves, 0x000000, 0.4) },
    { lift: 0, tone: fade(paints.leaves, 0x000000, 0.22) },
    { lift: 4, tone: paints.leaves },
    { lift: 9, tone: fade(paints.leaves, 0xffffff, 0.16) },
  ]) {
    const less = 1 - lift / 22
    for (const [dx, dy, radius] of [
      [0, -62, 21],
      [-15, -46, 17],
      [15, -46, 17],
    ]) {
      g.circle(
        x + (dx - lift * 0.4) * size,
        y + (dy - lift * 0.5) * size,
        radius * less * size,
      )
    }
    g.fill(tone)
  }
}
const drawHouse = (g: Graphics, paints: Paints, [x, y, size]: Spot) =>
  g
    .ellipse(x, y, 32 * size, 5 * size)
    .fill({ color: 0x000000, alpha: 0.14 })
    .rect(x - 22 * size, y - 28 * size, 44 * size, 28 * size)
    .fill(paints.walls)
    .rect(x - 5 * size, y - 16 * size, 10 * size, 16 * size)
    .fill(fade(paints.walls, 0x000000, 0.5))
    .rect(x - 17 * size, y - 21 * size, 8 * size, 8 * size)
    .rect(x + 9 * size, y - 21 * size, 8 * size, 8 * size)
    .fill(0xffdf6b)
    .poly([
      x - 29 * size,
      y - 26 * size,
      x - 15 * size,
      y - 48 * size,
      x + 15 * size,
      y - 48 * size,
      x + 29 * size,
      y - 26 * size,
    ])
    .fill(paints.roof)

type Spot = readonly [x: number, y: number, size: number]
const FAR_TREES: readonly Spot[] = [
  [-812, 432, 0.6],
  [-770, 424, 0.75],
  [-420, 436, 0.6],
  [-300, 446, 0.7],
]
const TREES: readonly Spot[] = [
  [-846, 556, 1.7],
  [-560, 536, 1.2],
  [-120, 566, 1.25],
]
const HOUSES: readonly Spot[] = [
  [-690, 424, 0.6],
  [-356, 446, 0.6],
]
/** The lakes, as they lie in the land. */
export const PONDS = [
  { paint: BLUE, x: -700, y: 590, wide: 96 },
  { paint: YELLOW, x: -430, y: 612, wide: 104 },
  { paint: RED, x: -196, y: 628, wide: 86 },
] as const

/** The picture as wide as the world: all of it in the paints that were mixed. */
const drawLand = (paints: Paints): Container => {
  const land = new Container()
  const sky = new Graphics()
    .rect(LEFT, TOP, FIELD.width, FIELD.height)
    .fill(fillOf("sky", paints.sky))
  const rainbow = new Graphics()
  RAINBOW.forEach((color, i) => {
    rainbow
      .moveTo(-130 + i * 11, 640)
      .lineTo(-130 + i * 11, 460)
      .arc(200, 460, 330 - i * 11, Math.PI, 2 * Math.PI)
      .stroke({ width: 11.5, color, alpha: 0.85 })
  })
  const edge = { width: 3, color: fade(paints.hill, 0x000000, 0.4) }
  const far = new Graphics()
    .moveTo(LEFT, 420)
    .bezierCurveTo(-760, 396, -640, 400, -540, 440)
    .bezierCurveTo(-440, 410, -260, 420, -60, 520)
    .lineTo(-60, 560)
    .lineTo(LEFT, 560)
    .closePath()
    .fill(fade(paints.hill, 0xffffff, 0.42))
    .poly([WIDTH, 398, RIGHT, 401, RIGHT, 470, WIDTH, 470])
    .fill(fade(paints.hill, 0xffffff, 0.53))
    .moveTo(WIDTH, 397)
    .lineTo(RIGHT, 400)
    .stroke(edge)
  // It goes on just as the hill in the picture ends, on both sides of it.
  const near = new Graphics()
    .moveTo(LEFT, 520)
    .bezierCurveTo(-700, 452, -520, 470, -380, 520)
    .bezierCurveTo(-240, 566, -110, 552, 0, 482)
    .lineTo(WIDTH, 452)
    .lineTo(RIGHT, 456)
    .lineTo(RIGHT, BOTTOM)
    .lineTo(LEFT, BOTTOM)
    .closePath()
    .fill(fillOf("hill", paints.hill))
  const lawn = new Graphics()
    // The shade in the picture, on both sides of it.
    .moveTo(LEFT, 566)
    .bezierCurveTo(-600, 640, -240, 540, 0, 580)
    .lineTo(0, BOTTOM)
    .lineTo(LEFT, BOTTOM)
    .closePath()
    .rect(WIDTH, 540, RIGHT - WIDTH, BOTTOM - 540)
    .rect(0, 640, WIDTH, BOTTOM - 640)
    .fill({ color: 0x000000, alpha: 0.07 })
  lawn
    .moveTo(236, 640)
    .quadraticCurveTo(206, 671, 202, BOTTOM)
    .lineTo(292, BOTTOM)
    .quadraticCurveTo(295, 668, 308, 640)
    .closePath()
    .fill({ color: 0xffffff, alpha: 0.45 })
  for (let i = 0; i < 90; i += 1) {
    const x = LEFT + ((i * 0.7549) % 1) * (PLACE.x - 10)
    const y = 556 + ((i * 0.5698) % 1) * 90
    lawn
      .moveTo(x, y)
      .lineTo(x - 2, y - 8)
      .moveTo(x + 4, y)
      .lineTo(x + 6, y - 7)
  }
  lawn.stroke({ width: 1.8, color: 0x000000, alpha: 0.2, cap: "round" })
  for (let i = 0; i < 70; i += 1) {
    const x = LEFT + ((i * 0.6181) % 1) * (PLACE.x - 10)
    lawn.circle(x, 560 + ((i * 0.7549) % 1) * 90, 1.6 + (i % 3) * 0.5)
  }
  lawn.fill({ color: 0xffffff, alpha: 0.75 })
  const line = new Graphics()
    .moveTo(LEFT, 520)
    .bezierCurveTo(-700, 452, -520, 470, -380, 520)
    .bezierCurveTo(-240, 566, -110, 552, 0, 480.5)
    .stroke(edge)
  const things = new Graphics()
  for (const spot of HOUSES) drawHouse(things, paints, spot)
  for (const spot of FAR_TREES) drawTree(things, paints, spot)
  const front = new Graphics()
  for (const { paint, x, y, wide } of PONDS) {
    const colour = paintOf(paint)
    front
      .ellipse(x, y, wide + 9, wide * 0.24 + 7)
      .fill(0xe9dfc4)
      .ellipse(x, y, wide, wide * 0.24)
      .fill(fade(colour, 0x000000, 0.18))
      .ellipse(x, y + 2, wide * 0.94, wide * 0.2)
      .fill(colour)
      .ellipse(x - wide * 0.36, y - wide * 0.07, wide * 0.3, 3.5)
      .fill({ color: 0xffffff, alpha: 0.5 })
  }
  for (const spot of TREES) drawTree(front, paints, spot)
  const strokes = drawStrokes(FIELD.width, FIELD.height, 520)
  strokes.position.set(LEFT, TOP)
  // For the words at the bottom.
  const foot = new Graphics()
    .rect(LEFT, BOTTOM - 40, FIELD.width, 40)
    .fill({ color: 0x000000, alpha: 0.4 })
  land.addChild(
    sky,
    rainbow,
    far,
    things,
    near,
    lawn,
    line,
    front,
    strokes,
    foot,
  )
  return land
}

/** At the very end the picture runs out over all that is around it. */
export const createPanorama = () => {
  const panorama = new Container()
  panorama.position.copyFrom(PLACE)
  panorama.visible = false
  const hole = new Graphics().circle(0, 0, 100).fill(0xffffff)
  hole.position.set(WIDTH / 2, 320)
  panorama.addChild(hole)
  let land: Container | null = null
  return {
    panorama,
    draw({ sinceEnd, paints }: Moment) {
      const age = (sinceEnd ?? 0) - OPENS_AFTER
      panorama.visible = age > 0
      if (age <= 0) return
      if (!land) {
        const paintFor = (id: PartId) =>
          paints[PARTS.findIndex((part) => part.id === id)]
        land = drawLand({
          sky: paintFor("sky"),
          hill: paintFor("hill"),
          trunk: paintFor("trunk"),
          leaves: paintFor("leaves"),
          walls: paintFor("walls"),
          roof: paintFor("roof"),
        })
        panorama.addChildAt(land, 0)
        land.mask = hole
      }
      const share = Math.min(1, age / OPENING)
      hole.scale.set(1.5 + share * share * 10.5)
      if (share === 1) land.mask = null
      hole.visible = share < 1
    },
  }
}

/** How much is left of the frame and all that is on it, from 1 to 0. */
export const frameLeft = ({ sinceEnd }: Moment): number =>
  1 - Math.max(0, Math.min(1, ((sinceEnd ?? 0) - OPENS_AFTER) / 50))
