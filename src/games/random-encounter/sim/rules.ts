import { FIELD } from "@/src/sim/field"
import type { GameInput } from "@/src/sim/input"
import { moveOn, type Fighter, type Side } from "./fighter"

const WALK = 5
const JUMP = 15.5
/** A stick is pushed some way only from here on. */
const PUSHED = 0.4

export type State = Readonly<{
  player: Fighter
  /** Up was pushed in the last step too, so it is no new jump. */
  wasUp: boolean
}>

export const begin = (_seed: number): State => ({
  player: { x: FIELD.width / 2, height: 0, vx: 0, rise: 0, facing: 1 },
  wasUp: false,
})

const pushedSide = ({ move }: GameInput): Side | 0 =>
  Math.abs(move.x) < PUSHED ? 0 : move.x < 0 ? -1 : 1

const control = (state: State, input: GameInput): Fighter => {
  const { player } = state
  if (player.height > 0) return player
  const way = pushedSide(input)
  const isJumping = input.move.y < -PUSHED && !state.wasUp
  return {
    ...player,
    facing: way || player.facing,
    vx: way * WALK,
    rise: isJumping ? JUMP : 0,
  }
}

export const step = (state: State, input: GameInput): State => ({
  player: moveOn(control(state, input)),
  wasUp: input.move.y < -PUSHED,
})

export const outcome = (_state: State): string | null => null
