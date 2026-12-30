import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import type { Player } from "./player"

export const BULLET_SPEED = 1100 / STEPS_PER_SECOND
/** Where the end of the gun is, from the middle of the player's feet. */
const GUN = { x: 28, y: -30 } as const

export type Bullet = Vector & Readonly<{ direction: 1 | -1 }>

export const bulletFrom = ({ x, y, facing }: Player): Bullet => ({
  x: x + facing * GUN.x,
  y: y + GUN.y,
  direction: facing,
})

export const flyOn = (bullets: readonly Bullet[]): readonly Bullet[] =>
  bullets
    .map((bullet) => ({
      ...bullet,
      x: bullet.x + bullet.direction * BULLET_SPEED,
    }))
    .filter(({ x }) => x > 0 && x < FIELD.width)
