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
  /** In steps. */
  life: number
  /** How much faster it falls with each step. */
  fall: number
  colour: number
  size: number
}>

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
          life: 80,
          fall: 0.16,
          colour,
          size: 0.3 + draw() * 0.8,
        }
      })
      drops = [...drops, ...fresh]
    },
    /** Drops that fall from a cloud. */
    rain(from: Vector, colour: number, since: number) {
      const fresh = Array.from({ length: 22 }, () => ({
        from: { x: from.x + (draw() - 0.5) * 80, y: from.y + 8 },
        speed: { x: 0, y: 0.5 + draw() * 2.5 },
        since,
        life: 90,
        fall: 0.09,
        colour,
        size: 0.35 + draw() * 0.3,
      }))
      drops = [...drops, ...fresh]
    },
    /** A little dust, where something was taken away. */
    puff(from: Vector, since: number) {
      const dust = [0, 1, 2, 3, 4].map((i) => ({
        from,
        speed: { x: Math.cos(i * 1.26) * 1.1, y: Math.sin(i * 1.26) * 1.1 },
        since,
        life: 18,
        fall: 0,
        colour: 0xd9dade,
        size: 0.9,
      }))
      drops = [...drops, ...dust]
    },
    draw(time: number) {
      drops = drops.filter(({ since, life }) => time - since < life)
      for (const drop of drops) {
        const { from, speed, since, life, fall, colour, size } = drop
        const age = Math.max(0, time - since)
        const spark = pool.next()
        spark.position.set(
          from.x + speed.x * age,
          from.y + speed.y * age + (fall * age ** 2) / 2,
        )
        spark.tint = colour
        spark.scale.set(size * (1 - (age / life) ** 3))
      }
      pool.finish()
    },
  }
}
