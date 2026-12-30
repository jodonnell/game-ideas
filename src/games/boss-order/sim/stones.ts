import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { FLOOR } from "./arena"
import type { Boss } from "./boss"

export const STONE = { reach: 42 } as const
/** Stones fall in every other column. */
export const COLUMNS = 10
export const COLUMN_WIDTH = FIELD.width / COLUMNS

/** Added to the speed of a stone in each step. */
const GRAVITY = 2300 / STEPS_PER_SECOND ** 2
/** How much later each comes loose than its neighbour nearer to the boss. */
const NEXT_STEPS = 3
/** Where they hang before they fall: a little can be seen. */
export const HANGING = -8

export type Stone = Vector &
  Readonly<{
    speed: number
    /** For how many steps it still hangs there. */
    wait: number
  }>

export const columnMiddle = (column: number) => (column + 0.5) * COLUMN_WIDTH

/** Whether the boss has marked a column for a stone to fall in. */
export const isMarked = ({ marksOdd }: Boss, column: number) =>
  (column % 2 === 1) === marksOdd

/** One at the top of each marked column. Those near the boss fall first. */
export const stonesFrom = (boss: Boss): readonly Stone[] =>
  Array.from({ length: COLUMNS }, (_, column) => column)
    .filter((column) => isMarked(boss, column))
    .map((column) => {
      const x = columnMiddle(column)
      const away = Math.abs(x - boss.x) / COLUMN_WIDTH
      return { x, y: HANGING, speed: 0, wait: Math.round(away * NEXT_STEPS) }
    })

export const fallOn = (stones: readonly Stone[]): readonly Stone[] =>
  stones
    .map((stone) => {
      if (stone.wait > 0) return { ...stone, wait: stone.wait - 1 }
      const speed = stone.speed + GRAVITY
      return { ...stone, speed, y: stone.y + speed }
    })
    .filter(({ y }) => y < FLOOR - STONE.reach / 2)
