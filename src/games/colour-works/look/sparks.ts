import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import { randomBelow, seedRandom } from "@/src/sim/random"
import { blobLook } from "./belts"
import { createPool } from "./pool"

type Drop = Readonly<{
  from: Vector
  /** In units a step. */
  speed: Vector
  since: number
  colour: number
  size: number
}>

const FALL = 0.16
const LIFE = 80

/** Paint that splashes about when a part is finished. */
export const createSparks = () => {
  const sparks = new Container()
  const pool = createPool(sparks, () => new Graphics(blobLook))
  let drops: readonly Drop[] = []
  let random = seedRandom(1)
  /** Any number from 0 to 1. */
  const draw = () => {
    const drawn = randomBelow(random, 1000)
    random = drawn.random
    return drawn.value / 1000
  }
  return {
    sparks,
    splash(from: Vector, colour: number, count: number, since: number) {
      const fresh = Array.from({ length: count }, () => {
        const angle = draw() * 2 * Math.PI
        const speed = 1.5 + draw() * 5
        return {
          from,
          speed: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed - 3 },
          since,
          colour,
          size: 0.3 + draw() * 0.8,
        }
      })
      drops = [...drops, ...fresh]
    },
    draw(time: number) {
      drops = drops.filter(({ since }) => time - since < LIFE)
      for (const { from, speed, since, colour, size } of drops) {
        const age = Math.max(0, time - since)
        const spark = pool.next()
        spark.position.set(
          from.x + speed.x * age,
          from.y + speed.y * age + (FALL * age ** 2) / 2,
        )
        spark.tint = colour
        spark.scale.set(size * (1 - (age / LIFE) ** 3))
      }
      pool.finish()
    },
  }
}
