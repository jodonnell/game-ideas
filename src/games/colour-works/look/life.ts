import { Container, Graphics } from "pixi.js"
import { BLUE, blend, RED, YELLOW } from "../sim/colour"
import type { Moment } from "./moment"
import { fade, paintOf } from "./paint"
import { HEIGHT, PLACE, WIDTH } from "./shapes"
import { createWords } from "./words"

/*
 * What comes alive in the picture once parts of it are painted. An age is how many
 * steps ago that was, or null until then.
 */

/** In units a step. */
const CLOUD_SPEED = 0.15
export const createCloud = (x: number, y: number, size: number) => {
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
  cloud.x = x
  return {
    cloud,
    /** Once the sky is painted there is wind, and light on them. */
    draw(age: number | null, isOpen: boolean, { elapsed }: Moment) {
      if (age !== null) cloud.x += CLOUD_SPEED * elapsed
      // In the wide picture they come from further away.
      if (cloud.x > WIDTH + 80) cloud.x = isOpen ? -PLACE.x - 80 : -80
      cloud.tint = fade(0xb2bacb, 0xffffff, Math.min(1, (age ?? 0) / 60))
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

/** One that grazes on the hill, once that is green. */
export const createSheep = () => {
  const sheep = new Container()
  const legs = new Graphics()
  for (const x of [-8, -4, 5, 9]) legs.rect(x, 4, 2.6, 9)
  legs.fill(0x3a3338)
  const wool = new Graphics()
    .ellipse(0, 14, 17, 3)
    .fill({ color: 0x000000, alpha: 0.15 })
  const curls = [
    [-9, 1, 6.5],
    [-4, -5, 7],
    [4, -5, 7],
    [10, 1, 6],
    [0, 2, 9],
  ]
  for (const [x, y, size] of curls) wool.circle(x, y, size + 1.2)
  wool.fill(0xb9b4bd)
  for (const [x, y, size] of curls) wool.circle(x, y, size)
  wool.fill(0xffffff)
  const head = new Graphics()
    .ellipse(-6, -5, 4, 2)
    .ellipse(0, 0, 4.5, 6)
    .fill(0x3a3338)
    .circle(1, -2, 1.1)
    .fill(0xffffff)
  sheep.addChild(legs, wool, head)
  return {
    sheep,
    draw(age: number | null) {
      sheep.visible = age !== null
      if (age === null) return
      // It hops in from the left, and then goes from tuft to tuft.
      const seconds = age / 60
      const walk = Math.max(0, seconds - 1.6) * 0.16
      const hop = seconds < 1.6 ? Math.abs(Math.sin(seconds * 5.9)) * 16 : 0
      const x =
        seconds < 1.6
          ? -30 + (seconds / 1.6) * 240
          : 210 - Math.sin(walk * Math.PI) * 28
      const isLeft = seconds > 1.6 && Math.cos(walk * Math.PI) > 0
      sheep.position.set(x, 596 - hop)
      sheep.scale.x = isLeft ? -1 : 1
      const graze = Math.max(0, Math.sin(seconds * 0.9)) * (hop > 0 ? 0 : 1)
      head.position.set(15, -3 + graze * 11)
      head.rotation = graze * 0.5
    },
  }
}

/** One that looks out of the hole in the trunk. */
export const createOwl = () => {
  const owl = new Container()
  const eyes = [-3.4, 3.4].map((x) => {
    const eye = new Graphics()
      .circle(0, 0, 3.3)
      .fill(0xffe066)
      .circle(0, 0, 1.6)
      .fill(0x1d1512)
    eye.x = x
    return eye
  })
  const beak = new Graphics().poly([-1.5, 2.5, 1.5, 2.5, 0, 6]).fill(0xe08a2c)
  owl.addChild(...eyes, beak)
  return {
    owl,
    draw(age: number | null) {
      const seconds = (age ?? 0) / 60
      owl.visible = seconds > 0.8
      const out = Math.min(1, Math.max(0, (seconds - 0.8) * 3))
      owl.position.set(121 + Math.sin(seconds * 0.8) * 1.2, 490 - out * 5)
      const isBlinking = seconds % 3.7 < 0.13 || seconds % 5.3 < 0.13
      for (const eye of eyes) eye.scale.y = isBlinking ? 0.12 : 1
    },
  }
}

/** Someone is at home once the walls are painted. */
export const createLights = () => {
  const lights = [228, 298].map((x) =>
    new Graphics()
      .roundRect(x - 5, 431, 36, 38, 7)
      .fill({ color: 0xffe27a, alpha: 0.35 })
      .rect(x, 436, 12, 12.5)
      .rect(x + 14.5, 436, 11.5, 12.5)
      .rect(x, 451.5, 12, 12.5)
      .rect(x + 14.5, 451.5, 11.5, 12.5)
      .fill(0xffdf6b),
  )
  return {
    lights,
    draw(age: number | null) {
      lights.forEach((light, i) => {
        const on = (age ?? 0) - 50 - i * 25
        light.visible = on > 0
        // It flickers as it comes on.
        light.alpha = on > 14 || on % 6 < 3 ? 1 : 0.3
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

/** With no more mixers than that at once, there is little left to save. */
const FEWEST = 2

/** A brass plate on the frame, for who painted it, and how cleverly. */
export const createPlate = () => {
  const plate = new Container()
  const back = new Graphics()
    .roundRect(-146, -13, 292, 28, 6)
    .fill({ color: 0x000000, alpha: 0.3 })
    .roundRect(-146, -15, 292, 28, 6)
    .fill(0x8a6a2c)
    .roundRect(-144, -13, 288, 24, 5)
    .fill(0xe2bd63)
    .circle(-135, -1, 2.5)
    .circle(135, -1, 2.5)
    .fill(0x8a6a2c)
  const text = createWords("", 15)
  text.tint = 0x4a3510
  text.y = -1
  plate.addChild(back, text)
  plate.position.set(WIDTH / 2, HEIGHT + 3)
  return {
    plate,
    draw(mixers: number, sinceEnd: number | null) {
      plate.visible = sinceEnd !== null
      if (sinceEnd === null) return
      const used = mixers === 1 ? "1 mixer" : `${mixers} mixers`
      text.text = `Mixed by you, with ${used}${mixers > FEWEST ? ". Fewer?" : ""}`
      const share = Math.min(1, sinceEnd / 20)
      plate.scale.set(1 + (1 - share) ** 2 * 1.5)
      plate.alpha = share
    },
  }
}
