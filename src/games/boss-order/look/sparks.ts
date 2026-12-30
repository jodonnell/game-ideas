import { Container, Graphics, Sprite, Texture } from "pixi.js"
import { FLOOR } from "../sim/arena"
import { between } from "./motion"

const MOST = 420

type Spark = {
  x: number
  y: number
  speedX: number
  speedY: number
  gravity: number
  size: number
  age: number
  life: number
  color: string
  turn: number
}

type Burst = Readonly<{
  x: number
  y: number
  count: number
  color: string
  /** The fastest, in units for each step. */
  speed: number
  size: number
  /** How many steps they last. */
  life: number
  /** Where they fly, as an angle, and how far to either side of it. */
  angle?: number
  spread?: number
  gravity?: number
}>

type Ring = { x: number; y: number; age: number; life: number } & Readonly<{
  size: number
  color: string
  width: number
}>

/** Chips, dust and rings, which only look good. */
export const createSparks = () => {
  const view = new Container()
  const rings = new Graphics()
  view.addChild(rings)
  const sprites = Array.from({ length: MOST }, () => {
    const sprite = new Sprite(Texture.WHITE)
    sprite.anchor.set(0.5)
    sprite.visible = false
    view.addChild(sprite)
    return sprite
  })
  let sparks: Spark[] = []
  let circles: Ring[] = []

  return {
    view,
    burst({
      x,
      y,
      count,
      color,
      speed,
      size,
      life,
      angle = -Math.PI / 2,
      spread = Math.PI,
      gravity = 0.35,
    }: Burst) {
      for (let i = 0; i < count; i += 1) {
        const way = angle + (Math.random() * 2 - 1) * spread
        const fast = speed * (0.25 + 0.75 * Math.random())
        sparks.push({
          x,
          y,
          speedX: Math.cos(way) * fast,
          speedY: Math.sin(way) * fast,
          gravity,
          size: size * (0.5 + 0.5 * Math.random()),
          age: 0,
          life: life * (0.6 + 0.4 * Math.random()),
          color,
          turn: Math.random() * Math.PI,
        })
      }
      if (sparks.length > MOST) sparks = sparks.slice(-MOST)
    },
    ring(ring: Omit<Ring, "age">) {
      circles.push({ ...ring, age: 0 })
    },
    step() {
      for (const spark of sparks) {
        spark.age += 1
        spark.x += spark.speedX
        spark.y += spark.speedY
        spark.speedY += spark.gravity
        spark.speedX *= 0.98
        if (spark.gravity > 0 && spark.y > FLOOR && spark.speedY > 0) {
          spark.y = FLOOR
          spark.speedY *= -0.4
          spark.speedX *= 0.7
        }
      }
      for (const ring of circles) ring.age += 1
      sparks = sparks.filter(({ age, life }) => age < life)
      circles = circles.filter(({ age, life }) => age < life)
    },
    draw(alpha: number) {
      sprites.forEach((sprite, i) => {
        const spark = sparks[i]
        sprite.visible = spark !== undefined
        if (!spark) return
        const left = 1 - spark.age / spark.life
        sprite.position.set(
          between(spark.x - spark.speedX, spark.x, alpha),
          between(spark.y - spark.speedY, spark.y, alpha),
        )
        sprite.scale.set(spark.size * Math.min(1, left * 2))
        sprite.rotation = spark.turn + spark.age * 0.15
        sprite.tint = spark.color
      })
      rings.clear()
      for (const { x, y, age, life, size, color, width } of circles) {
        const gone = (age + alpha) / life
        if (gone >= 1) continue
        const reach = size * (1 - (1 - gone) ** 3)
        rings
          .circle(x, y, reach)
          .stroke({ color, width: width * (1 - gone), alpha: 1 - gone })
      }
    },
  }
}
