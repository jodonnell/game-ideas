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
import { isAngry, isBreaking, type Boss } from "../sim/boss"
import { COLORS } from "./colors"
import {
  CHAIN_AT,
  createLantern,
  drawBeam,
  drawChain,
  drawHalo,
  drawPlatform,
  drawSacks,
  drawShade,
  drawSpout,
  drawTimber,
  LANTERN,
  MARGIN,
  SPOUT,
  WIDE,
} from "./mill"
import { between, createSpring } from "./motion"
import { show } from "./show"

const WINDOW = { x: FIELD.width * 0.76, y: 215, reach: 92 } as const

/** The colors of the room: by night, once the boss is angry, and at dawn. */
const NIGHT = {
  wall: "#20396a",
  brick: "#1a2f5a",
  gear: "#345089",
  timber: "#152244",
  sack: "#41609a",
} as const
const RAGE = {
  wall: "#37132a",
  brick: "#2b0e21",
  gear: "#64203a",
  timber: "#210a1a",
  sack: "#58203a",
} as const
const DAWN = {
  wall: "#a8746a",
  brick: "#96645f",
  gear: "#cf9f7c",
  timber: "#5a3b42",
  sack: "#dfb58d",
} as const
const GLOW = "#b02a45"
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

/** How far something is from the middle of the light that falls in. */
const LIGHT = { x: -510, y: FLOOR - WINDOW.y, half: 130 } as const
const besideLight = ({ x, y }: Vector) =>
  Math.abs((x - WINDOW.x) * LIGHT.y - (y - WINDOW.y) * LIGHT.x) /
  Math.hypot(LIGHT.x, LIGHT.y)

/** Light from the window to the floor, with the shadow of its bars. */
const drawLight = (color: string, alpha: number) => {
  const { half } = LIGHT
  const clear = new Color(color).setAlpha(0)
  const beam = new Graphics()
    .rect(0, -half, Math.hypot(LIGHT.x, LIGHT.y) + 100, 2 * half)
    .fill(
      new FillGradient({
        end: { x: 0, y: 1 },
        colorStops: [
          { offset: 0.05, color: clear },
          { offset: 0.3, color: new Color(color).setAlpha(alpha) },
          { offset: 0.46, color: new Color(color).setAlpha(alpha) },
          { offset: 0.5, color: new Color(color).setAlpha(alpha * 0.4) },
          { offset: 0.54, color: new Color(color).setAlpha(alpha) },
          { offset: 0.7, color: new Color(color).setAlpha(alpha) },
          { offset: 0.95, color: clear },
        ],
      }),
    )
  beam.position.set(WINDOW.x, WINDOW.y)
  beam.rotation = Math.atan2(LIGHT.y, LIGHT.x)
  return beam
}

/** Where that light falls on the floor. */
const drawPatch = (color: string, alpha: number) => {
  const middle = WINDOW.x + LIGHT.x
  const patch = new Graphics()
  for (const [from, to] of [
    [-150, -9],
    [9, 150],
  ] as const) {
    patch
      .poly([
        middle + from,
        FLOOR,
        middle + to,
        FLOOR,
        middle + to - 60,
        FLOOR + 80,
        middle + from - 60,
        FLOOR + 80,
      ])
      .fill({ color, alpha })
  }
  return patch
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

/** The light of a fire below the floor, that comes through once it is angry. */
const drawGlow = () =>
  new Graphics().rect(-MARGIN, FLOOR - 420, WIDE, 420).fill(
    new FillGradient({
      end: { x: 0, y: 1 },
      colorStops: [
        { offset: 0, color: new Color(GLOW).setAlpha(0) },
        { offset: 1, color: new Color(GLOW).setAlpha(0.6) },
      ],
    }),
  )

/** Flour that sinks through the air, and embers that rise in it. */
const createMotes = () => {
  const view = new Container()
  const motes = Array.from({ length: 80 }, (_, i) => {
    const mote = new Sprite(Texture.WHITE)
    mote.scale.set(2 + (i % 3))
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
        // One sees it where light falls on it.
        const lit = Math.max(0, 1 - besideLight(mote.position) / LIGHT.half)
        mote.alpha = 0.1 + (i % 4) * 0.05 + lit * 0.55
        mote.tint = heat > 0.5 ? COLORS.dangerLight : COLORS.moon
      })
    },
  }
}

/** Flour that runs from the spout, for as long as the mill works. */
const createFlow = () => {
  const view = new Container()
  const { x, y } = SPOUT
  view.addChild(
    new Graphics()
      .poly([x - 12, y, x + 12, y, x + 7, FLOOR - 40, x - 7, FLOOR - 40])
      .fill({ color: COLORS.white, alpha: 0.4 }),
  )
  const grains = Array.from({ length: 22 }, (_, i) => {
    const grain = new Sprite(Texture.WHITE)
    grain.anchor.set(0.5)
    grain.scale.set(3 + (i % 3), 16 + (i % 4) * 9)
    grain.alpha = 0.35
    view.addChild(grain)
    return grain
  })
  const height = FLOOR - 44 - SPOUT.y
  return {
    view,
    draw(run: number) {
      grains.forEach((grain, i) => {
        const fallen = (((run / 45 + i / grains.length) % 1) + 1) % 1
        grain.position.set(
          SPOUT.x + Math.sin(i * 2.4) * (8 - 3 * fallen),
          SPOUT.y + height * fallen ** 2,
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
    .fill(COLORS.white)
  const bricks = drawBricks()
  const timber = drawTimber()
  const sacks = drawSacks()
  const spout = drawSpout()
  const flow = createFlow()
  const lantern = createLantern()
  const moon = drawHalo("#7fa6ea", 0.62, 560)
  moon.position.set(WINDOW.x, WINDOW.y)
  const large = drawGear(210, 18)
  large.position.set(FIELD.width * 0.27, 330)
  const small = drawGear(112, 10)
  small.position.set(large.x + 330, 230)
  // The gears stand off the wall.
  const shadows = [large, small].map(({ x, y }, i) => {
    const shadow = i === 0 ? drawGear(210, 18) : drawGear(112, 10)
    shadow.position.set(x - 16, y + 20)
    shadow.tint = COLORS.outline
    shadow.alpha = 0.3
    return shadow
  })
  const glow = drawGlow()
  const night = drawLight(COLORS.moon, 0.3)
  const rage = drawSun("#7c1a35", "#f3b9ab", { x: 0, y: 0 }, 58)
  const dawn = new Container()
  dawn.addChild(
    drawSun(COLORS.dangerLight, COLORS.eye, { x: 0, y: 30 }, 46),
    drawLight(COLORS.dangerLight, 0.55),
  )
  const sun = drawHalo("#ffe2a0", 0.95, 640)
  sun.position.set(WINDOW.x, WINDOW.y)
  const shade = drawShade()
  const motes = createMotes()
  const floor = drawFloor()
  const patch = drawPatch(COLORS.moon, 0.16)
  const cracks = new Graphics()
  show(cracks, 0)
  const platforms = PLATFORMS.map((place) => {
    const shape = drawPlatform(place.width)
    // It tilts around its middle, and its chains stay upright.
    shape.pivot.x = place.width / 2
    shape.position.set(place.x + place.width / 2, place.y)
    const chains = [CHAIN_AT, place.width - CHAIN_AT].map((at) => {
      const chain = drawChain(place.y)
      chain.position.set(place.x + at, place.y)
      return chain
    })
    const tilt = createSpring(0)
    return {
      place,
      shape,
      chains,
      sunk: createSpring(0),
      speed: 0,
      tilt,
      turning: 0,
    }
  })
  view.addChild(
    wall,
    bricks,
    moon,
    timber,
    ...shadows,
    large,
    small,
    shade,
    sun,
    drawWindow(),
    rage,
    spout,
    flow.view,
    sacks,
    lantern.view,
    glow,
    night,
    dawn,
    motes.view,
    ...platforms.flatMap(({ chains, shape }) => [...chains, shape]),
    drawBeam(),
    floor,
    patch,
    cracks,
  )
  let turn = 0
  let speed = 0
  let sunk = 0
  let sinking = 1
  /** How far it burns, and how far the sun is up, from 0 to 1. */
  let heat = 0
  let light = 0
  let flowing = 1
  /** How far the lantern is out. */
  let dusk = 0

  type Platform = (typeof platforms)[number]
  const heightAt = (
    { place, shape, sunk, tilt }: Platform,
    x: number,
    alpha: number,
  ) => place.y + sunk.at(alpha) + (x - shape.x) * Math.sin(tilt.at(alpha))

  const colorOf = (night: string, rage: string, dawn: string) =>
    light > 0 ? mix(rage, dawn, light) : mix(night, rage, heat)
  const paint = () => {
    wall.tint = colorOf(NIGHT.wall, RAGE.wall, DAWN.wall)
    bricks.tint = colorOf(NIGHT.brick, RAGE.brick, DAWN.brick)
    large.tint = colorOf(NIGHT.gear, RAGE.gear, DAWN.gear)
    small.tint = large.tint
    timber.tint = colorOf(NIGHT.timber, RAGE.timber, DAWN.timber)
    sacks.tint = colorOf(NIGHT.sack, RAGE.sack, DAWN.sack)
    spout.tint = sacks.tint
    flow.view.tint = colorOf(COLORS.moon, "#c9788a", COLORS.eye)
    floor.tint = colorOf(FLOOR_TINT.night, FLOOR_TINT.rage, FLOOR_TINT.dawn)
    show(night, 1 - heat)
    show(moon, 1 - heat)
    show(patch, 1 - heat)
    show(rage, heat)
    show(dawn, light)
    show(sun, light)
    show(shade, 1 - 0.7 * light)
  }

  return {
    view,
    /** A platform gives as one lands on it, most where that is. */
    land({ x, y }: Vector) {
      for (const platform of platforms) {
        const { place } = platform
        const isOn = y === place.y && x > place.x - 20
        if (!isOn || x > place.x + place.width + 20) continue
        platform.speed = 4
        const middle = place.x + place.width / 2
        platform.turning = (0.016 * (x - middle)) / (place.width / 2)
      }
    },
    /** Whoever comes by the lantern sets it swinging. */
    brush({ x, y }: Vector, way: number) {
      if (Math.hypot(x - LANTERN.x, y - LANTERN.y) < 50) lantern.push(0.3 * way)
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
      lantern.push(amount)
    },
    /**
     * The mill runs faster once the boss is angry. It jams with the last blow.
     * The morning comes in as the boss breaks, and the mill goes on in peace.
     */
    onStep(now: Boss, isBroken: boolean) {
      const isBeaten = now.health === 0
      if (isBreaking(now)) dusk = between(dusk, 1, 0.12)
      const isMorning = light > 0.5
      if (isBeaten && !isMorning) speed *= -0.86
      else speed = between(speed, isAngry(now) && !isMorning ? 6 : 1, 0.03)
      // No flour comes while the mill is jammed.
      flowing = between(flowing, isBeaten && !isMorning ? 0 : 1, 0.12)
      turn += speed
      show(cracks, cracks.alpha - 0.008)
      sinking = isAngry(now) && !isBeaten ? -9 : 1
      sunk += sinking
      if (isAngry(now)) heat = between(heat, 1, 0.05)
      if (isBroken) light = between(light, 1, 0.025)
      lantern.step()
      for (const platform of platforms) {
        const down = platform.sunk.at(1)
        platform.speed = (platform.speed - down * 0.16) * 0.88
        platform.sunk.goTo(down + platform.speed, 1)
        const tilted = platform.tilt.at(1)
        platform.turning = (platform.turning - tilted * 0.05) * 0.93
        platform.tilt.goTo(tilted + platform.turning, 1)
      }
    },
    draw(alpha: number, time: number) {
      const turned = turn - speed * (1 - alpha)
      large.rotation = turned * 0.0015
      small.rotation = -turned * 0.0027
      paint()
      const burning = heat * Math.max(0, 1 - 2 * light)
      show(glow, burning * (0.85 + 0.15 * Math.sin(time * 0.13)))
      motes.draw(time, burning, sunk - sinking * (1 - alpha))
      flow.draw(turned)
      show(flow.view, flowing)
      lantern.draw(alpha, time, dusk)
      shadows[0].rotation = large.rotation
      shadows[1].rotation = small.rotation
      for (const platform of platforms) {
        const { shape, chains, tilt } = platform
        shape.y = platform.place.y + platform.sunk.at(alpha)
        shape.rotation = tilt.at(alpha)
        for (const chain of chains) chain.y = heightAt(platform, chain.x, alpha)
      }
    },
    /** How far whoever stands there is below where the platform hangs. */
    sunkAt({ x, y }: Vector) {
      const platform = platforms.find(({ place }) => {
        return (
          place.y === y && Math.abs(x - place.x - place.width / 2) < place.width
        )
      })
      return platform ? heightAt(platform, x, 1) - y : 0
    },
  }
}
