import type { Vector } from "@/src/sim/input"
import { FLOOR } from "./arena"

export const BOSS = { reach: 70, health: 120 } as const

export type Boss = Readonly<{
  /** Its middle: it is a wheel. */
  x: number
  y: number
  health: number
}>

export const newBoss = (x: number): Boss => ({
  x,
  y: FLOOR - BOSS.reach,
  health: BOSS.health,
})

export const isInBoss = ({ x, y }: Vector, boss: Boss) =>
  Math.hypot(x - boss.x, y - boss.y) < BOSS.reach
