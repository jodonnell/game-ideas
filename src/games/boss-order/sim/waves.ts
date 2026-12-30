import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { BOSS, type Boss } from "./boss"

export const WAVE = { reach: 18 } as const

export const WAVE_SPEED = 640 / STEPS_PER_SECOND

/** It runs along the floor to a wall. */
export type Wave = Vector & Readonly<{ direction: 1 | -1 }>

/** One to each side of where the boss came down. */
export const wavesFrom = ({ x, y }: Boss): readonly Wave[] =>
  ([-1, 1] as const).map((direction) => ({
    x,
    y: y + BOSS.reach - WAVE.reach,
    direction,
  }))

export const runOn = (waves: readonly Wave[]): readonly Wave[] =>
  waves
    .map((wave) => ({ ...wave, x: wave.x + wave.direction * WAVE_SPEED }))
    .filter(({ x }) => x > 0 && x < FIELD.width)
