import { Container, Graphics, Text } from "pixi.js"
import { BLUE, blend, RED, YELLOW } from "../sim/colour"
import { fade, paintOf } from "./paint"
import { HEIGHT, WIDTH } from "./shapes"

/*
 * What comes alive in the picture once parts of it are painted. An age is how many
 * steps ago that was, or null until then.
 */

export const createCloud = (
  x: number,
  y: number,
  size: number,
  speed: number,
) => {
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
export const createRainbow = () => {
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
export const createSmoke = () => {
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
export const createBirds = () => {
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
export const createSun = () => {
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
export const createApples = () =>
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

/** A brass plate on the frame, for how long the picture took. */
export const createPlate = () => {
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
