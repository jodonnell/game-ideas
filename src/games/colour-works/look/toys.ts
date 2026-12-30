import { Container, Graphics } from "pixi.js"
import { playSound } from "@/src/session/sound"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import type { Vector } from "@/src/sim/input"
import { BLUE } from "../sim/colour"
import type { State } from "../sim/rules"
import { RAINBOW } from "./life"
import type { Moment } from "./moment"
import { fade, paintOf } from "./paint"
import { OPENS_AFTER, PONDS } from "./panorama"
import type { Poked } from "./picture"
import { PLACE } from "./shapes"
import type { createSparks } from "./sparks"

/*
 * What there is to play with in the painted world, once the picture has run out
 * over all of it.
 */

const IS_WIDE_AFTER = OPENS_AFTER + 150
/** The meadow in front, where flowers can grow. */
const MEADOW_TOP = 520
const LEAP_STEPS = 56
/** Without a poke, a fish leaps every so many steps. */
const LEAP_EVERY = 4 * STEPS_PER_SECOND
const MOST_FLOWERS = 120

const ponds = PONDS.map(({ paint, x, y, wide }) => ({
  x: x + PLACE.x,
  y: y + PLACE.y,
  wide,
  colour: paintOf(paint),
}))

const drawFlower = (colour: number) => {
  const flower = new Graphics()
    .moveTo(0, 0)
    .quadraticCurveTo(3, -12, 0, -24)
    .stroke({ width: 3, color: 0x1f7a34, cap: "round" })
    .ellipse(6, -8, 6, 2.6)
    .fill(0x2b9444)
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * 2 * Math.PI
    flower.circle(Math.cos(angle) * 6.5, -26 + Math.sin(angle) * 6.5, 5.2)
  }
  return flower.fill(colour).circle(0, -26, 4).fill(0xfff3b8)
}

const drawFish = (colour: number) =>
  new Graphics()
    .poly([-10, 0, -20, -8, -20, 8])
    .fill(fade(colour, 0x000000, 0.25))
    .ellipse(0, 0, 14, 7.5)
    .fill(fade(colour, 0xffffff, 0.2))
    .circle(7, -2, 2)
    .fill(0x222222)

const SOUNDS: Readonly<Record<Poked, () => void>> = {
  sheep: () =>
    playSound({
      from: 420,
      to: 330,
      seconds: 0.35,
      wave: "triangle",
      volume: 0.14,
    }),
  owl: () =>
    playSound({
      from: 392,
      to: 330,
      seconds: 0.4,
      wave: "sine",
      volume: 0.16,
    }),
  lamp: () => playSound({ from: 900, to: 700, seconds: 0.04, volume: 0.1 }),
  tree: () => playSound({ from: 260, to: 180, seconds: 0.16, volume: 0.12 }),
  cloud: () =>
    playSound({
      from: 700,
      to: 500,
      seconds: 0.3,
      wave: "sine",
      volume: 0.1,
    }),
  sun: () =>
    playSound({
      from: 440,
      to: 880,
      seconds: 0.4,
      wave: "sine",
      volume: 0.12,
    }),
}

type Toys = Readonly<{
  sparks: ReturnType<typeof createSparks>
  /** Pokes what lives in the picture. */
  pokePicture: (at: Vector, time: number) => Poked | null
}>

export const createToys = ({ sparks, pokePicture }: Toys) => {
  const toys = new Container()
  const garden = new Container()
  garden.sortableChildren = true
  const fishes = ponds.map(({ colour }) => drawFish(colour))
  /** When each fish leapt last. */
  const leapt = ponds.map(() => -Infinity)
  toys.addChild(...fishes, garden)
  const flowers: { look: Graphics; since: number }[] = []
  let colours = 0
  let leaps = 0

  const leap = (i: number, steps: number) => {
    const { x, y, colour } = ponds[i]
    leapt[i] = steps
    sparks.splash({ x: x - 30, y }, colour, 9, steps)
    playSound({ from: 260, to: 620, seconds: 0.1, wave: "sine", volume: 0.08 })
  }
  const plant = ({ x, y }: Vector, steps: number) => {
    const look = drawFlower(RAINBOW[colours % RAINBOW.length])
    look.position.set(x, y)
    look.zIndex = y
    garden.addChild(look)
    flowers.push({ look, since: steps })
    if (flowers.length > MOST_FLOWERS) flowers.shift()?.look.destroy()
    const pitch = 330 * 2 ** ([0, 2, 4, 7, 9][colours % 5] / 12)
    playSound({ from: pitch, to: pitch, seconds: 0.3, volume: 0.12 })
  }
  const poke = (at: Vector, steps: number) => {
    const poked = pokePicture(at, steps)
    if (poked) {
      SOUNDS[poked]()
      if (poked === "cloud") sparks.rain(at, paintOf(BLUE), steps)
      return
    }
    const pond = ponds.findIndex(
      ({ x, y, wide }) =>
        Math.hypot((at.x - x) / wide, (at.y - y) / (wide * 0.24)) < 1.1,
    )
    if (pond >= 0) {
      leap(pond, steps)
      return
    }
    colours += 1
    if (at.y > MEADOW_TOP) plant(at, steps)
    else sparks.splash(at, RAINBOW[colours % RAINBOW.length], 24, steps)
  }

  return {
    toys,
    onStep(before: State, now: State, sinceEnd: number, steps: number) {
      if (sinceEnd < IS_WIDE_AFTER) return
      if (now.pokes > before.pokes) poke(now.cursor, steps)
      if ((sinceEnd - IS_WIDE_AFTER) % LEAP_EVERY === LEAP_EVERY / 2) {
        leap(leaps % ponds.length, steps)
        leaps += 1
      }
      leapt.forEach((since, i) => {
        const { x, y, colour } = ponds[i]
        if (steps - since !== LEAP_STEPS) return
        sparks.splash({ x: x + 30, y }, colour, 9, steps)
      })
    },
    draw({ time }: Moment) {
      fishes.forEach((fish, i) => {
        const share = (time - leapt[i]) / LEAP_STEPS
        fish.visible = share > 0 && share < 1
        const { x, y } = ponds[i]
        fish.position.set(
          x + (share - 0.5) * 60,
          y - Math.sin(share * Math.PI) * 62,
        )
        fish.rotation = (share - 0.5) * 2.2
      })
      for (const { look, since } of flowers) {
        const share = Math.min(1, Math.max(0, (time - since) / 26))
        look.scale.set(share + Math.sin(share * Math.PI) * 0.35)
        look.rotation = Math.sin(time * 0.03 + look.x) * 0.07
      }
    },
  }
}
