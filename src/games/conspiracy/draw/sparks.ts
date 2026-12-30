import { Graphics } from "pixi.js"
import { STEPS_PER_SECOND } from "@/src/sim/pace"

type Spark = Readonly<{
  /** In the world, which goes past the runner. */
  x: number
  y: number
  /** In pixels a second. */
  right: number
  down: number
  born: number
  /** In steps. */
  lasts: number
  size: number
  color: number
  shape: "dust" | "shard"
}>

export type Burst = Readonly<{
  x: number
  y: number
  count: number
  colors: readonly number[]
  /** How fast they fly apart. */
  force: number
  shape: Spark["shape"]
  size?: number
}>

const MOST = 160
const GRAVITY = 900

/** Dust and splinters. */
export const createSparks = () => {
  const graphics = new Graphics()
  let sparks: Spark[] = []
  return {
    graphics,
    burst({ x, y, count, colors, force, shape, size = 8 }: Burst, now: number) {
      for (let i = 0; i < count; i += 1) {
        const angle = -Math.PI * Math.random()
        const speed = force * (0.35 + 0.65 * Math.random())
        sparks.push({
          // They don't all begin in one point, as that looks like a flower.
          x: x + (shape === "shard" ? 90 * (Math.random() - 0.5) : 0),
          y: y + (shape === "shard" ? 90 * (Math.random() - 0.5) : 0),
          right: Math.cos(angle) * speed,
          down: Math.sin(angle) * speed * (shape === "dust" ? 0.35 : 1),
          born: now,
          lasts: 18 + 22 * Math.random(),
          size: size * (0.5 + Math.random()),
          color: colors[i % colors.length],
          shape,
        })
      }
      sparks = sparks.slice(-MOST)
    },
    draw(now: number, camera: number) {
      graphics.clear()
      // Those from later on are gone too, when they were carried back.
      sparks = sparks.filter(
        ({ born, lasts }) => now >= born - 1 && now < born + lasts,
      )
      for (const spark of sparks) {
        const age = (now - spark.born) / spark.lasts
        const time = (now - spark.born) / STEPS_PER_SECOND
        const x = spark.x - camera + spark.right * time
        const isDust = spark.shape === "dust"
        const y =
          spark.y + spark.down * time + (isDust ? 0 : GRAVITY * time * time) / 2
        const size = spark.size * (isDust ? 0.6 + age : 1 - age)
        if (isDust) {
          graphics
            .circle(x, y, size)
            .fill({ color: spark.color, alpha: 0.55 * (1 - age) })
        } else {
          const turned = spark.born + time * 14 * Math.sign(spark.right)
          const cos = Math.cos(turned) * size
          const sin = Math.sin(turned) * size
          graphics
            .poly([
              x + cos,
              y + sin,
              x - sin * 0.5,
              y + cos * 0.5,
              x - cos,
              y - sin,
            ])
            .fill(spark.color)
        }
      }
    },
  }
}
