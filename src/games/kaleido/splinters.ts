import { Graphics } from "pixi.js"
import type { Point } from "./polar"

type Splinter = {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  turn: number
  spin: number
  age: number
  life: number
  color: string
}

type Burst = Readonly<{
  at: Point
  count: number
  speed: number
  size: number
  color: string
}>

/** Bits of glass that fly off and fade. They decide nothing, so chance is fine here. */
export const createSplinters = () => {
  const element = new Graphics()
  let all: Splinter[] = []
  return {
    element,
    burst({ at, count, speed, size, color }: Burst) {
      for (let i = 0; i < count; i += 1) {
        const way = Math.random() * 2 * Math.PI
        const fast = speed * (0.25 + Math.random())
        all.push({
          ...at,
          vx: Math.cos(way) * fast,
          vy: Math.sin(way) * fast,
          size: size * (0.4 + Math.random()),
          turn: way,
          spin: (Math.random() - 0.5) * 0.4,
          age: 0,
          life: 20 + Math.random() * 25,
          color,
        })
      }
    },
    step() {
      for (const each of all) {
        each.x += each.vx
        each.y += each.vy
        each.vx *= 0.94
        each.vy *= 0.94
        each.turn += each.spin
        each.age += 1
      }
      all = all.filter(({ age, life }) => age < life)
    },
    /** `alpha` is how far it is from the last step to this one. */
    draw(alpha: number) {
      element.clear()
      for (const { size, turn, age, life, color, ...each } of all) {
        const x = each.x - each.vx * (1 - alpha)
        const y = each.y - each.vy * (1 - alpha)
        const [cos, sin] = [Math.cos(turn) * size, Math.sin(turn) * size]
        element
          .poly([
            x + cos,
            y + sin,
            x - sin * 0.45,
            y + cos * 0.45,
            x - cos * 0.7,
            y - sin * 0.7,
          ])
          .fill({ color, alpha: 1 - age / life })
      }
    },
  }
}
