import { Container, Graphics, Text } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import type { Factory } from "../sim/factory"
import { BLUE, blend, RED, YELLOW } from "../sim/colour"
import { PARTS } from "../sim/picture"
import { ease, type Moment } from "./moment"
import { fade, paintOf } from "./paint"
import { fillOf, HEIGHT, SHAPES, WIDTH, type PartId } from "./shapes"

/** Where the picture hangs. */
const PLACE = { x: 892, y: 20 } as const

/** From the back to the front. */
const ORDER = ["sky", "hill", "trunk", "leaves", "walls", "roof"] as const

/** A part all in one colour. */
const drawPart = (id: PartId, colour: number): Container => {
  const { outline, details } = SHAPES[id]
  const part = new Container()
  if (id !== "sky") {
    part.addChild(
      outline(new Graphics()).stroke({
        width: 5,
        color: fade(colour, 0x000000, 0.4),
        join: "round",
      }),
    )
  }
  part.addChild(outline(new Graphics()).fill(fillOf(id, colour)))
  part.addChild(details(new Graphics()))
  return part
}

const WAVE = 60
/** The top of paint that rises: a line that goes up and down. */
const traceWave = () => {
  const wave = new Graphics().moveTo(-2 * WAVE, 0)
  for (let x = -2 * WAVE; x < WIDTH + 2 * WAVE; x += WAVE) {
    wave
      .quadraticCurveTo(x + WAVE / 4, -9, x + WAVE / 2, 0)
      .quadraticCurveTo(x + (WAVE * 3) / 4, 9, x + WAVE, 0)
  }
  return wave
}
const drawWave = () =>
  traceWave()
    .lineTo(WIDTH + 2 * WAVE, HEIGHT * 1.2)
    .lineTo(-2 * WAVE, HEIGHT * 1.2)
    .closePath()
    .fill(0xffffff)

const createCloud = (x: number, y: number, size: number, speed: number) => {
  const cloud = new Graphics()
  // The same puffs twice: the upper ones are lit.
  for (const { lift, color } of [
    { lift: 0, color: 0xd5dbe8 },
    { lift: 5, color: 0xffffff },
  ]) {
    cloud
      .ellipse(0, -lift, 50 - lift, 15 - lift / 2)
      .ellipse(-20, -13 - lift / 2, 22 - lift / 2, 19 - lift / 2)
      .ellipse(10, -20 - lift / 2, 28 - lift / 2, 25 - lift / 2)
      .ellipse(30, -8 - lift / 2, 18 - lift / 2, 14 - lift / 2)
      .fill(color)
  }
  cloud.scale.set(size)
  cloud.y = y
  const round = WIDTH + 160
  return {
    cloud,
    /** Once the sky is painted there is wind. */
    draw(wind: number) {
      cloud.x = ((x + wind * speed + 80) % round) - 80
    },
  }
}

/** The colours of a rainbow, all mixed from the three lakes. */
export const RAINBOW = [
  RED,
  blend([RED, YELLOW]),
  YELLOW,
  blend([YELLOW, BLUE]),
  BLUE,
  blend([BLUE, RED]),
].map(paintOf)

/** What comes when all is painted: all the colours that the lakes can make. */
const createRainbow = () => {
  const rainbow = new Graphics()
  return {
    rainbow,
    draw(age: number | null) {
      if (age === null) return
      const share = Math.min(1, age / 110)
      if (share === 1 && rainbow.label === "whole") return
      rainbow.label = share === 1 ? "whole" : ""
      rainbow.clear()
      const reach = Math.PI * (1 - (1 - share) ** 3)
      RAINBOW.forEach((color, i) => {
        rainbow
          .arc(200, 460, 330 - i * 11, Math.PI, Math.PI + reach)
          .stroke({ width: 11.5, color, alpha: 0.85 })
      })
    },
  }
}

const SMOKE = [0, 1, 2, 3, 4, 5, 6]
const createSmoke = () => {
  const smoke = new Container()
  const puffs = SMOKE.map(() => new Graphics().circle(0, 0, 12).fill(0xffffff))
  smoke.addChild(...puffs)
  return {
    smoke,
    draw(isLit: boolean, seconds: number) {
      smoke.visible = isLit
      puffs.forEach((puff, i) => {
        const age = (seconds / 6 + i / SMOKE.length) % 1
        puff.position.set(
          311 + Math.sin(age * 6) * 6 * age + age * 30,
          314 - age * 96,
        )
        puff.scale.set(0.4 + age * 0.9)
        puff.alpha = Math.min(1, age * 8) * (1 - age) * 0.75
      })
    },
  }
}

/** Two birds that cross the sky now and then, once it is painted. */
const createBirds = () => {
  const birds = [0, 1].map(() => new Graphics())
  return {
    birds,
    draw(age: number | null) {
      birds.forEach((bird, i) => {
        bird.visible = age !== null
        if (age === null) return
        const flown = (age * 0.6 + 60 - i * 26) % (WIDTH + 700)
        const flap = Math.sin(age / 7 + i * 2) * 5
        bird.position.set(WIDTH + 20 - flown, 128 + i * 16 + flown * 0.06)
        bird
          .clear()
          .moveTo(-9, -flap)
          .quadraticCurveTo(-4, -5, 0, 0)
          .quadraticCurveTo(4, -5, 9, -flap)
          .stroke({ width: 2.4, color: 0x2a3350, cap: "round" })
      })
    },
  }
}

/** It comes up behind everything when all is painted. */
const createSun = () => {
  const sun = new Container()
  const rays = new Graphics()
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * 2 * Math.PI
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    rays.moveTo(cos * 41, sin * 41).lineTo(cos * 54, sin * 54)
  }
  rays.stroke({ width: 6, color: 0xffe066, cap: "round" })
  const disc = new Graphics()
  // A glow that fades outwards.
  for (let i = 0; i < 12; i += 1) {
    disc.circle(0, 0, 90 - i * 5).fill({ color: 0xfff0b0, alpha: 0.05 })
  }
  disc
    .circle(0, 0, 32)
    .fill(paintOf(YELLOW))
    .circle(-5, -6, 22)
    .fill({ color: 0xffffff, alpha: 0.25 })
  sun.addChild(disc, rays)
  sun.position.set(74, 78)
  return {
    sun,
    draw(age: number | null, seconds: number) {
      sun.visible = age !== null
      const share = Math.min(1, (age ?? 0) / 50)
      sun.scale.set(share + Math.sin(share * Math.PI) * 0.35)
      rays.rotation = seconds * 0.15
    },
  }
}

const APPLES = [
  [64, 262],
  [112, 226],
  [168, 250],
  [92, 318],
  [150, 326],
  [196, 292],
  [48, 322],
] as const
/** They ripen one after another when all is painted. */
const createApples = () =>
  APPLES.map(([x, y], i) => {
    const apple = new Graphics()
      .circle(0, 0, 7.5)
      .fill(fade(paintOf(RED), 0x000000, 0.25))
      .circle(-0.5, -0.7, 6.3)
      .fill(paintOf(RED))
      .circle(-2.4, -2.8, 1.8)
      .fill({ color: 0xffffff, alpha: 0.7 })
      .moveTo(0, -6)
      .lineTo(1.5, -10)
      .stroke({ width: 2, color: 0x4a2a12, cap: "round" })
    apple.position.set(x, y)
    return {
      apple,
      draw(age: number | null) {
        const share = Math.max(0, Math.min(1, ((age ?? 0) - 60 - i * 9) / 16))
        apple.visible = share > 0
        apple.scale.set(share + Math.sin(share * Math.PI) * 0.6)
      },
    }
  })

const createPart = (id: PartId) => {
  const index = PARTS.findIndex((part) => part.id === id)
  const { outline, top, bottom, grey } = SHAPES[id]
  const part = new Container()
  const paint = drawPart(id, paintOf(PARTS[index].wants))
  const wave = drawWave()
  const surface = traceWave().stroke({ width: 7, color: 0xffffff, alpha: 0.4 })
  const clip = outline(new Graphics()).fill(0xffffff)
  surface.mask = clip
  paint.mask = wave
  part.addChild(drawPart(id, grey), paint, wave, surface, clip)
  let level = 0
  let mud = 0
  return {
    id,
    part,
    draw(factory: Factory, moment: Moment) {
      const { filled, wrong } = factory.parts[index]
      const { seconds } = moment
      const age = moment.ages[index]
      const share = filled / PARTS[index].amount
      level = ease(level, share, 0.08, moment)
      mud = ease(mud, wrong ? 1 : 0, 0.1, moment)
      const isWhole = age !== null && level > 0.995
      paint.visible = level > 0.002
      paint.tint = fade(0xffffff, 0x9a8468, mud)
      if (isWhole) paint.mask = null
      wave.visible = !isWhole
      surface.visible = !isWhole && paint.visible
      wave.x = -((seconds * 24) % WAVE)
      wave.y = bottom + 12 - level * (bottom - top + 24)
      surface.position.copyFrom(wave.position)
      const flash = age === null ? 0 : Math.max(0, 1 - age / 40)
      if (id !== "sky" && id !== "hill") {
        const size = 1 + Math.sin(flash * Math.PI) * 0.06
        const middle = {
          x: id === "walls" || id === "roof" ? 276 : 118,
          y: bottom,
        }
        part.pivot.copyFrom(middle)
        part.position.copyFrom(middle)
        part.scale.set(size)
      }
      // The crown moves in the wind, once it is alive.
      if (id === "leaves" && age !== null) {
        part.rotation = Math.sin(seconds * 1.1) * 0.012
      }
    },
  }
}

/** A brass plate on the frame, for how long the picture took. */
const createPlate = () => {
  const plate = new Container()
  const back = new Graphics()
    .roundRect(-84, -13, 168, 28, 6)
    .fill({ color: 0x000000, alpha: 0.3 })
    .roundRect(-84, -15, 168, 28, 6)
    .fill(0x8a6a2c)
    .roundRect(-82, -13, 164, 24, 5)
    .fill(0xe2bd63)
    .circle(-73, -1, 2.5)
    .circle(73, -1, 2.5)
    .fill(0x8a6a2c)
  const text = new Text({
    style: {
      fontFamily: "Open Sans, sans-serif",
      fontSize: 15,
      fill: 0x4a3510,
    },
    anchor: 0.5,
    resolution: 2,
  })
  text.y = -1
  plate.addChild(back, text)
  plate.position.set(WIDTH / 2, HEIGHT + 3)
  return {
    plate,
    draw(words: string | null, age: number) {
      plate.visible = words !== null
      if (!words) return
      if (text.text !== words) text.text = words
      const share = Math.min(1, age / 20)
      plate.scale.set(1 + (1 - share) ** 2 * 1.5)
      plate.alpha = share
    },
  }
}

/** Strokes of a brush all over it. */
const drawStrokes = () => {
  const strokes = new Graphics()
  for (let i = 0; i < 190; i += 1) {
    const x = ((i * 137.5) % (WIDTH + 120)) - 80
    const y = (i * 61.8) % HEIGHT
    const width = 50 + ((i * 31) % 90)
    strokes
      .moveTo(x, y)
      .quadraticCurveTo(x + width / 2, y - 7, x + width, y + 2)
      .stroke({
        width: 2 + (i % 4),
        color: i % 2 === 0 ? 0xffffff : 0x000000,
        alpha: 0.05,
        cap: "round",
      })
  }
  return strokes
}

export const createPicture = () => {
  const picture = new Container()
  picture.position.copyFrom(PLACE)
  const frame = new Graphics()
    .rect(-14, -11, WIDTH + 28, HEIGHT + 28)
    .fill({ color: 0x000000, alpha: 0.2 })
    .rect(-12, -12, WIDTH + 24, HEIGHT + 24)
    .fill(0xb9b4a8)
    .rect(-10, -10, WIDTH + 20, HEIGHT + 20)
    .fill(0xf0ede6)
    .rect(-3, -3, WIDTH + 6, HEIGHT + 6)
    .fill(0xb9b4a8)
  const clip = new Graphics().rect(0, 0, WIDTH, HEIGHT).fill(0xffffff)
  const canvas = new Container()
  canvas.mask = clip

  const parts = ORDER.map(createPart)
  const [sky, hill, ...rest] = parts
  const [, leaves] = rest
  const clouds = [
    createCloud(270, 100, 1, 9),
    createCloud(60, 58, 0.7, 5),
    createCloud(330, 200, 0.6, 14),
  ]
  const rainbow = createRainbow()
  const smoke = createSmoke()
  const sun = createSun()
  const birds = createBirds()
  const apples = createApples()
  leaves.part.addChild(...apples.map(({ apple }) => apple))
  canvas.addChild(
    sky.part,
    sun.sun,
    rainbow.rainbow,
    ...clouds.map(({ cloud }) => cloud),
    ...birds.birds,
    hill.part,
    drawStrokes(),
    smoke.smoke,
    ...rest.map(({ part }) => part),
  )
  const plate = createPlate()
  picture.addChild(frame, clip, canvas, plate.plate)

  const ageOf = (id: PartId, ages: readonly (number | null)[]) =>
    ages[PARTS.findIndex((part) => part.id === id)]
  return {
    picture,
    draw(factory: Factory, words: string | null, moment: Moment) {
      const { ages, seconds, sinceEnd } = moment
      for (const part of parts) part.draw(factory, moment)
      for (const { draw } of clouds) draw((ageOf("sky", ages) ?? 0) / 60)
      smoke.draw(ageOf("roof", ages) !== null, seconds)
      birds.draw(ageOf("sky", ages))
      sun.draw(sinceEnd, seconds)
      for (const apple of apples) apple.draw(sinceEnd)
      rainbow.draw(sinceEnd)
      plate.draw(words, sinceEnd ?? 0)
    },
  }
}

/** Where in the field a part has its middle. */
export const middleOf = (id: PartId): Vector => {
  const { top, bottom } = SHAPES[id]
  const x = {
    sky: 184,
    hill: 184,
    trunk: 118,
    leaves: 118,
    walls: 276,
    roof: 276,
  }
  return { x: PLACE.x + x[id], y: PLACE.y + (top + bottom) / 2 }
}

/** A small one of a part alone, in the colour it wants. */
export const drawIcon = (id: PartId, colour: number, size: number) => {
  const icon = new Container()
  if (id === "sky") {
    const half = size / 2
    icon.addChild(
      new Graphics()
        .roundRect(-half, -half, size, size, 9)
        .fill(colour)
        .ellipse(0, 6, 13, 4.5)
        .ellipse(-5, 2, 6, 5)
        .ellipse(3, 0, 7, 6.5)
        .fill(0xffffff),
    )
    return icon
  }
  const part = drawPart(id, colour)
  const { x, y, width, height } = part.getLocalBounds()
  const scale = size / Math.max(width, height)
  part.scale.set(scale)
  part.position.set(-(x + width / 2) * scale, -(y + height / 2) * scale)
  icon.addChild(part)
  return icon
}
