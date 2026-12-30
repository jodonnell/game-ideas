import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { FLOOR } from "./arena"
import type { Boss } from "./boss"

export const STONE = { reach: 42 } as const
/** Stones fall in every other column. */
export const COLUMNS = 10
export const COLUMN_WIDTH = FIELD.width / COLUMNS

const SPEED = 800 / STEPS_PER_SECOND

export const columnMiddle = (column: number) => (column + 0.5) * COLUMN_WIDTH

/** Whether the boss has marked a column for a stone to fall in. */
export const isMarked = ({ marksOdd }: Boss, column: number) =>
  (column % 2 === 1) === marksOdd

/** One at the top of each marked column. */
export const stonesFrom = (boss: Boss): readonly Vector[] =>
  Array.from({ length: COLUMNS }, (_, column) => column)
    .filter((column) => isMarked(boss, column))
    .map((column) => ({ x: columnMiddle(column), y: -STONE.reach }))

export const fallOn = (stones: readonly Vector[]): readonly Vector[] =>
  stones
    .map(({ x, y }) => ({ x, y: y + SPEED }))
    .filter(({ y }) => y < FLOOR - STONE.reach / 2)
