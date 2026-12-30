import { FIELD } from "@/src/sim/field"
import type { GameInput, Vector } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { randomBelow, seedRandom } from "@/src/sim/random"

/** How far the player reaches from their middle, in units of the field. */
export const REACH = 24
export const ROUND_STEPS = 20 * STEPS_PER_SECOND
const SPEED = 480 / STEPS_PER_SECOND

export type State = Readonly<{
  player: Vector
  dot: Vector
  score: number
  stepsLeft: number
  random: number
}>

/** A new place for the dot, where the player can get to. */
const placeDot = (random: number): Pick<State, "dot" | "random"> => {
  const x = randomBelow(random, FIELD.width - 2 * REACH)
  const y = randomBelow(x.random, FIELD.height - 2 * REACH)
  return {
    dot: { x: REACH + x.value, y: REACH + y.value },
    random: y.random,
  }
}

export const begin = (seed: number): State => ({
  player: { x: FIELD.width / 2, y: FIELD.height / 2 },
  score: 0,
  stepsLeft: ROUND_STEPS,
  ...placeDot(seedRandom(seed)),
})

const within = (value: number, size: number) =>
  Math.max(REACH, Math.min(size - REACH, value))

export const step = (state: State, { move }: GameInput): State => {
  if (state.stepsLeft === 0) return state
  const player = {
    x: within(state.player.x + move.x * SPEED, FIELD.width),
    y: within(state.player.y + move.y * SPEED, FIELD.height),
  }
  const next = { ...state, player, stepsLeft: state.stepsLeft - 1 }
  const { dot } = state
  return Math.hypot(player.x - dot.x, player.y - dot.y) < REACH
    ? { ...next, ...placeDot(state.random), score: state.score + 1 }
    : next
}

export const outcome = ({ stepsLeft, score }: State): string | null =>
  stepsLeft === 0 ? `${score} dots` : null
