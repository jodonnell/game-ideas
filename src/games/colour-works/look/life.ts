import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import { BLUE, blend, RED, YELLOW } from "../sim/colour"
import { ease, type Moment } from "./moment"
import { fade, paintOf } from "./paint"
import { PLACE, WIDTH } from "./shapes"

/*
 * What comes alive in the picture once parts of it are painted. An age is how many
 * steps ago that was, or null until then.
 */

const isNear = (a: Vector, b: Vector, reach: number) =>
  Math.hypot(a.x - b.x, a.y - b.y) < reach

/** What a poke sets off: a swing from side to side that dies down. */
const createJolt = (length: number) => {
  let since = -Infinity
  return {
    start(time: number) {
      since = time
      return true
    },
    at(time: number) {
      const share = Math.max(0, (time - since) / length)
      return share < 1 ? Math.sin(share * Math.PI * 3) * (1 - share) : 0
    },
  }
}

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
  const jolt = createJolt(30)
  return {
    cloud,
    poke: (at: Vector, time: number) =>
      isNear(at, cloud, 48 * size) && jolt.start(time),
    /** Once the sky is painted there is wind, and light on them. */
    draw(age: number | null, isOpen: boolean, { elapsed, time }: Moment) {
      if (age !== null) cloud.x += CLOUD_SPEED * elapsed
      // In the wide picture they come from further away.
      if (cloud.x > WIDTH + 80) cloud.x = isOpen ? -PLACE.x - 80 : -80
      const squash = jolt.at(time) * 0.22
      cloud.scale.set(size * (1 + squash), size * (1 - squash))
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

/** Where the sheep goes, and where it goes once the frame is gone. */
const TUFTS = [182, 236, 208]
const WIDE_TUFTS = [-60, 190, 40, 330, 120, -20, 262]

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
  /** Where it is, once it has come. */
  let x = 210
  let goal = 0
  let grazesUntil = 0
  let runsUntil = 0
  return {
    sheep,
    poke(at: Vector, time: number) {
      if (!isNear(at, sheep, 30)) return false
      runsUntil = time + 90
      grazesUntil = 0
      goal += 1
      return true
    },
    draw(age: number | null, isOpen: boolean, { time, elapsed }: Moment) {
      sheep.visible = age !== null
      if (age === null) return
      const seconds = age / 60
      if (seconds < 1.6) {
        // It hops in from the left.
        const hop = Math.abs(Math.sin(seconds * 5.9)) * 16
        sheep.position.set(-30 + (seconds / 1.6) * 240, 596 - hop)
        return
      }
      // And then it goes from tuft to tuft.
      const tufts = isOpen ? WIDE_TUFTS : TUFTS
      const to = tufts[goal % tufts.length]
      const isRunning = time < runsUntil
      const isGrazing = time < grazesUntil
      const pace = isRunning ? 1.9 : 0.35
      if (!isGrazing) {
        sheep.scale.x = to < x ? -1 : 1
        x += Math.sign(to - x) * Math.min(Math.abs(to - x), pace * elapsed)
        if (x === to) {
          goal += 1
          grazesUntil = isRunning ? 0 : time + 200
        }
      }
      const hop = isRunning ? Math.abs(Math.sin(time * 0.16)) * 17 : 0
      const step = isGrazing ? 0 : Math.abs(Math.sin(time * 0.12)) * 1.6
      sheep.position.set(x, 596 - hop - step)
      const graze = isGrazing ? 0.6 + 0.4 * Math.sin(time * 0.12) : 0
      head.position.y =
        -3 + ease(head.position.y + 3, graze * 11, 0.1, { elapsed })
      head.position.x = 15
      head.rotation = (head.position.y + 3) * 0.045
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
  const jolt = createJolt(70)
  return {
    owl,
    poke: (at: Vector, time: number) => isNear(at, owl, 14) && jolt.start(time),
    draw(age: number | null, { time }: Moment) {
      const seconds = (age ?? 0) / 60
      owl.visible = seconds > 0.8
      const out = Math.min(1, Math.max(0, (seconds - 0.8) * 3))
      owl.position.set(121 + Math.sin(seconds * 0.8) * 1.2, 490 - out * 5)
      owl.rotation = jolt.at(time) * 0.6
      owl.scale.set(1 + Math.abs(jolt.at(time)) * 0.5)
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
  const isOut = [false, false]
  return {
    lights,
    /** Switches the lamp behind a window. */
    poke({ x, y }: Vector) {
      const i = [240, 311].findIndex((middle) => Math.abs(x - middle) < 22)
      if (i < 0 || Math.abs(y - 450) > 24) return false
      isOut[i] = !isOut[i]
      return true
    },
    draw(age: number | null) {
      lights.forEach((light, i) => {
        const on = (age ?? 0) - 50 - i * 25
        light.visible = on > 0 && !isOut[i]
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
  const jolt = createJolt(80)
  let turned = 0
  return {
    sun,
    poke: (at: Vector, time: number) => isNear(at, sun, 60) && jolt.start(time),
    draw(age: number | null, { time, elapsed }: Moment) {
      sun.visible = age !== null
      const share = Math.min(1, (age ?? 0) / 50)
      const swing = jolt.at(time)
      sun.scale.set(share + Math.sin(share * Math.PI) * 0.35 + swing * 0.2)
      turned += (0.0025 + Math.abs(swing) * 0.12) * elapsed
      rays.rotation = turned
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
/** How long one that fell lies there, and until it has grown again, in steps. */
const LIES = 170
const REGROWN = LIES + 40
const GRAVITY = 0.28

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
    /** When it fell, until it has grown again. */
    let fell = -Infinity
    return {
      apple,
      hangs: (time: number) => time - fell > REGROWN,
      fall(time: number) {
        fell = time
      },
      draw(age: number | null, time: number) {
        const since = time - fell
        const isDown = since < LIES
        const grown = isDown ? 1 : (since - LIES) / 40
        const ripe = ((age ?? 0) - 60 - i * 9) / 16
        const share = Math.max(0, Math.min(1, ripe, grown))
        apple.visible = share > 0
        apple.scale.set(share + Math.sin(share * Math.PI) * 0.6)
        apple.position.set(x, y)
        apple.alpha = isDown ? Math.min(1, (LIES - since) / 20) : 1
        if (!isDown) return
        // Down to the ground, where it jumps twice and rolls off a little.
        const ground = 566 + (i % 3) * 9
        const falls = Math.sqrt((2 * (ground - y)) / GRAVITY)
        const later = since - falls
        const jumps = [30, 16].reduce(
          ({ height, left }, length) => ({
            height:
              left >= 0 && left < length
                ? (GRAVITY / 2) * left * (length - left)
                : height,
            left: left - length,
          }),
          { height: 0, left: later },
        )
        apple.y =
          later < 0 ? y + (GRAVITY / 2) * since ** 2 : ground - jumps.height
        const roll =
          Math.max(0, Math.min(46, later)) * (i % 2 === 0 ? -0.5 : 0.5)
        apple.x = x + roll
        apple.rotation = roll * 0.13
      },
    }
  })
