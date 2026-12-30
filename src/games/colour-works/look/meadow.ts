import { Container, Graphics, GraphicsContext } from "pixi.js"
import { randomBelow, seedRandom } from "@/src/sim/random"
import {
  CELL,
  CELLS,
  centreOf,
  inletOf,
  isLand,
  lakeBeside,
} from "../sim/ground"
import { PARTS } from "../sim/picture"
import type { Moment } from "./moment"
import { fade } from "./paint"

const GREY = 0xa3a5aa
const LEAF = 0x5f9e54
/** Little things that grow, each with the colour it wakes up in. */
const PLANTS = [
  { colour: LEAF, look: grass() },
  { colour: LEAF, look: grass() },
  { colour: 0xffffff, look: flower() },
  { colour: 0xffd84a, look: flower() },
  { colour: 0xff7f8c, look: flower() },
  { colour: 0xb98af0, look: flower() },
] as const
/** How fast a finished part's colour runs over the ground, in units a step. */
export const WAVE_SPEED = 14

function grass() {
  return new GraphicsContext()
    .moveTo(-5, 0)
    .quadraticCurveTo(-5, -6, -8, -9)
    .moveTo(0, 0)
    .quadraticCurveTo(0, -8, 1, -13)
    .moveTo(5, 0)
    .quadraticCurveTo(5, -5, 9, -8)
    .stroke({ width: 2.6, color: 0xffffff, cap: "round" })
}
/** A few of them together, the first the biggest. */
function flower() {
  const look = new GraphicsContext()
  for (const [x, y, size] of [
    [0, 0, 1],
    [11, 5, 0.65],
    [-7, 9, 0.5],
  ]) {
    for (let petal = 0; petal < 5; petal += 1) {
      const angle = (petal / 5) * 2 * Math.PI
      const [far, wide] = [4 * size, 3.1 * size]
      look.circle(x + Math.cos(angle) * far, y + Math.sin(angle) * far, wide)
    }
    look
      .fill(0xffffff)
      .circle(x, y, 2.4 * size)
      .fill(0xa8a8a8)
  }
  return look
}

/** What grows on the ground. It is grey until the colour of a part reaches it. */
export const createMeadow = () => {
  const meadow = new Container()
  let random = seedRandom(4)
  const draw = (max: number) => {
    const drawn = randomBelow(random, max)
    random = drawn.random
    return drawn.value
  }
  const plants = Array.from({ length: CELLS }, (_, cell) => cell)
    .filter((cell) => isLand(cell) && !lakeBeside(cell) && draw(3) === 0)
    .map((cell) => {
      const { colour, look } = PLANTS[draw(PLANTS.length)]
      const part = draw(PARTS.length)
      const plant = new Graphics(look)
      const { x, y } = centreOf(cell)
      plant.position.set(x + draw(CELL / 2) - 10, y + draw(CELL / 2) - 6)
      const from = centreOf(inletOf(part))
      const far = Math.hypot(plant.x - from.x, plant.y - from.y)
      meadow.addChild(plant)
      return { plant, colour, part, delay: far / WAVE_SPEED }
    })

  return {
    meadow,
    draw({ ages, seconds }: Moment) {
      for (const { plant, colour, part, delay } of plants) {
        const age = Math.max(0, (ages[part] ?? 0) - delay)
        const share = Math.min(1, age / 30)
        plant.tint = fade(GREY, colour, share)
        plant.scale.set(0.8 + share * 0.2 + Math.sin(share * Math.PI) * 0.7)
        plant.rotation = Math.sin(seconds * 1.3 + plant.x) * 0.08 * share
      }
    },
  }
}
