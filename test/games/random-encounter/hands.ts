import { step, type State } from "@/src/games/random-encounter/sim/rules"
import { NO_INPUT, type GameInput } from "@/src/sim/input"

export const push = (x: number, y = 0): GameInput => ({
  ...NO_INPUT,
  move: { x, y },
})

export const after = (state: State, input: GameInput, steps: number) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = step(now, input)
  return now
}

/** Steps on until something is so, and fails if it never is. */
export const until = (
  state: State,
  isSo: (state: State) => boolean,
  input: GameInput = NO_INPUT,
): State => {
  let now = state
  for (let i = 0; i < 1200; i += 1) {
    if (isSo(now)) return now
    now = step(now, input)
  }
  throw new Error(`It never came to be: ${isSo}`)
}
