import { Container, Graphics, GraphicsContext } from "pixi.js"
import { randomBelow, seedRandom } from "@/src/sim/random"
import { CELLS, centreOf, inletOf, isLand, lakeBeside } from "../sim/ground"
import type { Factory } from "../sim/factory"
import { PARTS } from "../sim/picture"
import type { PartId } from "./shapes"
import { ease, type Moment } from "./moment"
import { fade } from "./paint"

const GREY = 0xa3a5aa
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
function mushrooms() {
  const look = new GraphicsContext()
  for (const [x, y, size] of [
    [0, 0, 1],
    [10, 3, 0.65],
  ]) {
    look
      .roundRect(x - 2.5 * size, y - 1, 5 * size, 8 * size, 2)
      .fill(0xe8e4da)
      .moveTo(x - 8 * size, y)
      .quadraticCurveTo(x, y - 15 * size, x + 8 * size, y)
      .closePath()
      .fill(0xffffff)
  }
  return look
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

/** What each part of the picture lets grow. Only the grass is there before. */
const PLANTS: Readonly<Record<PartId, GraphicsContext>> = {
  sky: flower(),
  leaves: grass(),
  hill: grass(),
  trunk: mushrooms(),
  walls: flower(),
  roof: flower(),
}

/** A few stones that lean on each other, lit from above. */
function stones() {
  const look = new GraphicsContext()
  for (const [x, y, wide, high] of [
    [-5, 2, 11, 8],
    [8, 5, 7, 5],
    [1, 9, 4, 3],
  ]) {
    look
      .ellipse(x + 1, y + high * 0.6, wide * 1.1, high * 0.55)
      .fill({ color: 0x000000, alpha: 0.18 })
      .ellipse(x, y, wide, high)
      .fill(0x7d8390)
      .ellipse(x - wide * 0.12, y - high * 0.22, wide * 0.78, high * 0.68)
      .fill(0xa3a9b5)
      .ellipse(x - wide * 0.25, y - high * 0.42, wide * 0.4, high * 0.3)
      .fill(0xc3c8d2)
  }
  return look
}

/** What grows on the ground, in the paint that wakes it up. */
export const createMeadow = () => {
  const meadow = new Container()
  let random = seedRandom(4)
  const draw = (max: number) => {
    const drawn = randomBelow(random, max)
    random = drawn.random
    return drawn.value
  }
  // Each part lets as much grow as any other, but in no order that is seen.
  let bag: readonly number[] = []
  const nextPart = () => {
    if (bag.length === 0) bag = PARTS.map((_, part) => part)
    const part = bag[draw(bag.length)]
    bag = bag.filter((each) => each !== part)
    return part
  }
  const plants = Array.from({ length: CELLS }, (_, cell) => cell)
    .filter((cell) => isLand(cell) && !lakeBeside(cell) && draw(10) < 2)
    .map((cell) => {
      const part = nextPart()
      const { id } = PARTS[part]
      const plant = new Graphics(PLANTS[id])
      const { x, y } = centreOf(cell)
      // Clear of any belt in the cells beside it.
      plant.position.set(x + draw(9) - 6, y + draw(7) - 3)
      const from = centreOf(inletOf(part))
      const far = Math.hypot(plant.x - from.x, plant.y - from.y)
      meadow.addChild(plant)
      const small = id === "leaves" || id === "hill" ? 0.8 : 0
      return { plant, cell, part, small, delay: far / WAVE_SPEED, room: 1 }
    })

  const grown = new Set(plants.map(({ cell }) => cell))
  const stoneLook = stones()
  const rocks = Array.from({ length: CELLS }, (_, cell) => cell)
    .filter((cell) => isLand(cell) && !lakeBeside(cell) && !grown.has(cell))
    .filter(() => draw(100) < 5)
    .map((cell) => {
      const rock = new Graphics(stoneLook)
      rock.position.copyFrom(centreOf(cell))
      const side = draw(2) === 0 ? 1 : -1
      meadow.addChild(rock)
      return { rock, cell, side, room: 1 }
    })

  return {
    meadow,
    draw(things: Factory["things"], moment: Moment) {
      const { ages, paints, seconds } = moment
      for (const each of rocks) {
        const { rock, cell, side } = each
        each.room = ease(each.room, things[cell] ? 0 : 1, 0.12, moment)
        rock.visible = each.room > 0.02
        rock.scale.set(each.room * side, each.room)
      }
      for (const each of plants) {
        const { plant, cell, part, small, delay } = each
        // It makes way for what is built, and grows again after.
        each.room = ease(each.room, things[cell] ? 0 : 1, 0.12, moment)
        const age = Math.max(0, (ages[part] ?? 0) - delay)
        const share = Math.min(1, age / 30)
        plant.tint = fade(GREY, fade(paints[part], 0xffffff, 0.22), share)
        const swell = Math.sin(share * Math.PI) * 0.7
        plant.scale.set(each.room * (small + share * (1.1 - small) + swell))
        plant.visible = plant.scale.x > 0.02
        plant.rotation = Math.sin(seconds * 1.3 + plant.x) * 0.08 * share
      }
    },
  }
}
