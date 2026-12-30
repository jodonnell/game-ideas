import { Container, Graphics, Sprite, Texture } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import { FLOOR, PLATFORMS } from "../sim/arena"
import { COLORS } from "./colors"
import { between, createSpring } from "./motion"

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

/** Brighter towards its middle, so that it has no edges. */
const drawBeam = (color: string, alpha: number) => {
  const { x, y, reach } = WINDOW
  const beam = new Graphics()
  const parts = 12
  for (let i = 1; i <= parts; i += 1) {
    const top = (reach * 0.8 * i) / parts
    const bottom = (230 * i) / parts
    beam
      .poly([
        { x: x - top, y: y - top },
        { x: x + top, y: y + top },
        { x: x - 510 + bottom, y: FLOOR },
        { x: x - 510 - bottom, y: FLOOR },
      ])
      .fill({ color, alpha })
  }
  return beam
}

/** The same window in the morning, which comes once the boss is broken. */
const drawMorning = () => {
  const { x, y, reach } = WINDOW
  const morning = new Graphics()
    .rect(-MARGIN, -MARGIN, WIDE, FLOOR + MARGIN)
    .fill({ color: COLORS.danger, alpha: 0.13 })
  for (let i = 1; i <= 16; i += 1) {
    morning
      .circle(x, y, reach + (17 - i) * 16)
      .fill({ color: COLORS.dangerLight, alpha: 0.016 })
  }
  return morning
    .circle(x, y, reach)
    .fill(COLORS.dangerLight)
    .circle(x, y + 30, 46)
    .fill(COLORS.eye)
    .moveTo(x, y - reach)
    .lineTo(x, y + reach)
    .moveTo(x - reach, y)
    .lineTo(x + reach, y)
    .stroke({ color: COLORS.wallDark, width: 9 })
}

/** Hung on two ropes, from its own place at the top. */
const drawPlatform = (width: number, y: number) => {
  const platform = new Graphics()
  for (const rope of [16, width - 16]) {
    platform
      .moveTo(rope, -MARGIN)
      .lineTo(rope, y + 4)
      .stroke({ color: COLORS.woodDark, width: 4 })
      .circle(rope, y + 5, 7)
      .fill(COLORS.woodDark)
  }
  return platform
    .roundRect(-3, y - 1, width + 6, 24, 5)
    .fill(COLORS.outline)
    .roundRect(0, y, width, 18, 4)
    .fill(COLORS.woodDark)
    .roundRect(0, y, width, 9, 4)
    .fill(COLORS.wood)
}

const drawFloor = () => {
  const floor = new Graphics()
    .rect(-MARGIN, FLOOR, WIDE, 200)
    .fill(COLORS.floor)
    .rect(-MARGIN, FLOOR, WIDE, 6)
    .fill(COLORS.floorTop)
  for (let i = -1; i < 14; i += 1) {
    floor
      .moveTo(i * 100 + 40, FLOOR + 6)
      .lineTo(i * 100 + 30, FLOOR + 140)
      .stroke({ color: COLORS.floorDark, width: 3 })
  }
  return floor
}

/** From a fire below, which is lit once the boss is angry. */
const drawGlow = () => {
  const glow = new Graphics()
  const parts = 40
  for (let i = 0; i < parts; i += 1) {
    const height = 640 * (1 - i / parts)
    glow
      .rect(-MARGIN, FLOOR - height, WIDE, height)
      .fill({ color: COLORS.danger, alpha: 0.0075 })
  }
  return glow
}

/** Flour, that hangs in the air. */
const createMotes = () => {
  const view = new Container()
  const motes = Array.from({ length: 46 }, (_, i) => {
    const mote = new Sprite(Texture.WHITE)
    mote.scale.set(2 + (i % 3))
    mote.alpha = 0.1 + (i % 4) * 0.06
    mote.tint = COLORS.moon
    view.addChild(mote)
    return { mote, x: (i * 487) % FIELD.width, y: (i * 233) % FLOOR }
  })
  return {
    view,
    draw(time: number) {
      motes.forEach(({ mote, x, y }, i) => {
        const across = x + Math.sin(time * 0.006 + i) * 40 + time * 0.12
        mote.position.set(
          across % FIELD.width,
          (y + time * (0.1 + (i % 5) * 0.03)) % FLOOR,
        )
      })
    },
  }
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
  const motes = createMotes()
  const morning = new Container()
  morning.addChild(drawMorning(), drawBeam(COLORS.dangerLight, 0.03))
  const platforms = PLATFORMS.map((place) => {
    const shape = drawPlatform(place.width, place.y)
    shape.x = place.x
    return { place, shape, sunk: createSpring(0), speed: 0 }
  })
  view.addChild(
    wall,
    drawBricks(),
    drawWindow(),
    large,
    small,
    drawBeam(COLORS.moon, 0.01),
    morning,
    motes.view,
    glow,
    ...platforms.map(({ shape }) => shape),
    drawFloor(),
  )
  let turn = 0
  let speed = 0
  let heat = 0
  let dawn = 0

  return {
    view,
    /** A platform gives a little as one lands on it. */
    land({ x, y }: Vector) {
      for (const platform of platforms) {
        const { place } = platform
        const isOn = y === place.y && x > place.x - 20
        if (isOn && x < place.x + place.width + 20) platform.speed = 2.4
      }
    },
    /** All of them swing as something heavy comes down. */
    shakeUp(amount: number) {
      for (const platform of platforms) platform.speed = 5 * amount
    },
    /**
     * The mill runs faster once the boss is angry. It jams with the last blow,
     * and the morning comes in as the boss breaks.
     */
    onStep(isAngry: boolean, isBeaten: boolean, isBroken: boolean) {
      speed = isBeaten ? speed * -0.86 : between(speed, isAngry ? 5 : 1, 0.03)
      if (isBroken) dawn = between(dawn, 1, 0.025)
      turn += speed
      for (const platform of platforms) {
        const down = platform.sunk.at(1)
        platform.speed = (platform.speed - down * 0.16) * 0.88
        platform.sunk.goTo(down + platform.speed, 1)
      }
      heat += ((isAngry && !isBeaten ? 1 : 0) - heat) * 0.04
    },
    draw(alpha: number, time: number) {
      const turned = turn - speed * (1 - alpha)
      large.rotation = turned * 0.0015
      small.rotation = -turned * 0.0027
      motes.draw(time)
      morning.alpha = dawn
      for (const { shape, sunk } of platforms) shape.y = sunk.at(alpha)
      glow.alpha = heat * (0.85 + 0.15 * Math.sin(time * 0.13))
    },
  }
}
