import {
  Color,
  Container,
  FillGradient,
  Graphics,
  Sprite,
  Texture,
} from "pixi.js"
import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import { FLOOR, PLATFORMS } from "../sim/arena"
import { COLORS } from "./colors"
import { between, createSpring } from "./motion"
import { show } from "./show"

/** It is drawn wider than the field, so that no edge shows as it shakes. */
const MARGIN = 60
const WIDE = FIELD.width + 2 * MARGIN
const WINDOW = { x: FIELD.width * 0.76, y: 215, reach: 92 } as const

/** The colors of the room: by night, once the boss is angry, and at dawn. */
const NIGHT = { wall: "#1b2440", brick: "#161d35", gear: "#273358" } as const
const RAGE = { wall: "#37132a", brick: "#2b0e21", gear: "#64203a" } as const
const DAWN = { wall: "#4a3947", brick: "#40303f", gear: "#6e5157" } as const
const FLAMES = ["#481630", "#5f1b36"] as const
const FLOOR_TINT = {
  night: "#ffffff",
  rage: "#e58d9f",
  dawn: "#ffdcb4",
} as const

const mix = (from: string, to: string, part: number) => {
  const a = new Color(from).toArray()
  const b = new Color(to).toArray()
  return new Color(a.map((each, i) => between(each, b[i], part))).toNumber()
}

const drawGear = (reach: number, teeth: number) => {
  // A ring with spokes: the wall is seen in between.
  const gear = new Graphics()
    .circle(0, 0, reach)
    .fill(COLORS.white)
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
      .fill(COLORS.white)
  }
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI
    const x = Math.cos(angle) * reach * 0.78
    const y = Math.sin(angle) * reach * 0.78
    gear
      .moveTo(-x, -y)
      .lineTo(x, y)
      .stroke({ color: COLORS.white, width: reach * 0.13 })
  }
  return gear.circle(0, 0, reach * 0.2).fill(COLORS.white)
}

const drawBricks = () => {
  const bricks = new Graphics()
  for (let i = 0; i < 46; i += 1) {
    const row = (i * 7) % 15
    const x = ((i * 397) % 1300) - 20 + (row % 2) * 38
    bricks.roundRect(x, 30 + row * 40, 70, 32, 4).fill(COLORS.white)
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
    .circle(x - 6, y + 4, 56)
    .fill(COLORS.moon)
    .circle(x + 16, y - 10, 48)
    .fill(COLORS.sky)
    .moveTo(x, y - reach)
    .lineTo(x, y + reach)
    .moveTo(x - reach, y)
    .lineTo(x + reach, y)
    .stroke({ color: COLORS.wallDark, width: 9 })
}

/** Light from the window to the floor, brighter towards its middle. */
const drawBeam = (color: string, alpha: number) => {
  const to = { x: -510, y: FLOOR - WINDOW.y }
  const half = 130
  const clear = new Color(color).setAlpha(0)
  const beam = new Graphics()
    .rect(0, -half, Math.hypot(to.x, to.y) + 100, 2 * half)
    .fill(
      new FillGradient({
        end: { x: 0, y: 1 },
        colorStops: [
          { offset: 0.05, color: clear },
          { offset: 0.5, color: new Color(color).setAlpha(alpha) },
          { offset: 0.95, color: clear },
        ],
      }),
    )
  beam.position.set(WINDOW.x, WINDOW.y)
  beam.rotation = Math.atan2(to.y, to.x)
  return beam
}

/** The same window with another light behind it. */
const drawSun = (sky: string, sun: string, at: Vector, size: number) => {
  const { x, y, reach } = WINDOW
  return new Graphics()
    .circle(x, y, reach)
    .fill(sky)
    .circle(x + at.x, y + at.y, size)
    .fill(sun)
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

/** The mill burns behind the boss once it is angry. It is dim: no danger. */
const drawFlames = (flames: Graphics, heat: number, time: number) => {
  flames.clear()
  FLAMES.forEach((color, row) => {
    const width = 130 - row * 30
    const count = Math.ceil(WIDE / width) + 1
    flames.moveTo(-MARGIN, FLOOR)
    for (let i = 0; i < count; i += 1) {
      const x = -MARGIN + i * width
      const flicker =
        Math.sin(time * 0.07 + i * 2.3) + Math.sin(time * 0.11 + i * 4.1)
      const height = (112 - row * 50 + flicker * 20) * heat
      const tip = x + width / 2 + Math.sin(time * 0.05 + i * 1.7) * 26
      flames
        .quadraticCurveTo(x + width * 0.35, FLOOR - 20, tip, FLOOR - height)
        .quadraticCurveTo(x + width * 0.75, FLOOR - 40, x + width, FLOOR)
    }
    flames.fill(color)
  })
}

/** Flour that sinks through the air, and embers that rise in it. */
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
    draw(time: number, heat: number, sunk: number) {
      motes.forEach(({ mote, x, y }, i) => {
        const across = x + Math.sin(time * 0.006 + i) * 40 + time * 0.12
        mote.position.set(
          across % FIELD.width,
          (((y + sunk * (0.1 + (i % 5) * 0.03)) % FLOOR) + FLOOR) % FLOOR,
        )
        mote.tint = heat > 0.5 ? COLORS.dangerLight : COLORS.moon
      })
    },
  }
}

/** An old mill, seen from the side. What is only behind stays dim. */
export const createArena = () => {
  const view = new Container()
  const wall = new Graphics()
    .rect(-MARGIN, -MARGIN, WIDE, FLOOR + 2 * MARGIN)
    .fill(COLORS.white)
  const bricks = drawBricks()
  const large = drawGear(210, 18)
  large.position.set(FIELD.width * 0.27, 330)
  const small = drawGear(112, 10)
  small.position.set(large.x + 330, 230)
  const flames = new Graphics()
  const night = drawBeam(COLORS.moon, 0.17)
  const rage = drawSun("#7c1a35", "#f3b9ab", { x: 0, y: 0 }, 58)
  const dawn = new Container()
  dawn.addChild(
    drawSun(COLORS.dangerLight, COLORS.eye, { x: 0, y: 30 }, 46),
    drawBeam(COLORS.dangerLight, 0.55),
  )
  const motes = createMotes()
  const floor = drawFloor()
  const cracks = new Graphics()
  show(cracks, 0)
  const platforms = PLATFORMS.map((place) => {
    const shape = drawPlatform(place.width, place.y)
    shape.x = place.x
    return { place, shape, sunk: createSpring(0), speed: 0 }
  })
  view.addChild(
    wall,
    bricks,
    drawWindow(),
    rage,
    large,
    small,
    flames,
    night,
    dawn,
    motes.view,
    ...platforms.map(({ shape }) => shape),
    floor,
    cracks,
  )
  let turn = 0
  let speed = 0
  let sunk = 0
  /** How far it burns, and how far the sun is up, from 0 to 1. */
  let heat = 0
  let light = 0

  const colorOf = (night: string, rage: string, dawn: string) =>
    light > 0 ? mix(rage, dawn, light) : mix(night, rage, heat)
  const paint = () => {
    wall.tint = colorOf(NIGHT.wall, RAGE.wall, DAWN.wall)
    bricks.tint = colorOf(NIGHT.brick, RAGE.brick, DAWN.brick)
    large.tint = colorOf(NIGHT.gear, RAGE.gear, DAWN.gear)
    small.tint = large.tint
    floor.tint = colorOf(FLOOR_TINT.night, FLOOR_TINT.rage, FLOOR_TINT.dawn)
    show(night, 1 - heat)
    show(rage, heat)
    show(dawn, light)
  }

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
    /** The floor breaks where something heavy comes down. */
    crack(x: number, amount: number) {
      cracks.clear()
      cracks.position.set(x, FLOOR)
      for (const side of [-1, 1]) {
        for (const [from, steep] of [
          [10, 0.9],
          [40, 0.45],
          [70, 0.2],
        ] as const) {
          const far = side * amount
          cracks
            .moveTo(far * from, 0)
            .lineTo(far * (from + 26), 12 * steep + 4)
            .lineTo(far * (from + 34), 24 * steep + 6)
            .lineTo(far * (from + 74), 34 * steep + 6)
        }
      }
      cracks.stroke({ color: COLORS.outline, width: 5, cap: "round" })
      show(cracks, 1)
    },
    /** All of them swing as something heavy comes down. */
    shakeUp(amount: number) {
      for (const platform of platforms) platform.speed = 8 * amount
    },
    /**
     * The mill runs faster once the boss is angry. It jams with the last blow,
     * and the morning comes in as the boss breaks.
     */
    onStep(isAngry: boolean, isBeaten: boolean, isBroken: boolean) {
      speed = isBeaten ? speed * -0.86 : between(speed, isAngry ? 6 : 1, 0.03)
      turn += speed
      show(cracks, cracks.alpha - 0.008)
      sunk += isAngry && !isBeaten ? -9 : 1
      if (isAngry) heat = between(heat, 1, 0.05)
      if (isBroken) light = between(light, 1, 0.025)
      for (const platform of platforms) {
        const down = platform.sunk.at(1)
        platform.speed = (platform.speed - down * 0.16) * 0.88
        platform.sunk.goTo(down + platform.speed, 1)
      }
    },
    draw(alpha: number, time: number) {
      const turned = turn - speed * (1 - alpha)
      large.rotation = turned * 0.0015
      small.rotation = -turned * 0.0027
      paint()
      const burning = heat * Math.max(0, 1 - 2 * light)
      flames.visible = burning > 0.02
      if (flames.visible) drawFlames(flames, burning, time)
      motes.draw(time, burning, sunk)
      for (const { shape, sunk } of platforms) shape.y = sunk.at(alpha)
    },
  }
}
