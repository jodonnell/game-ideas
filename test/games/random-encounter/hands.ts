import { HABITS, type Enemy } from "@/src/games/random-encounter/sim/enemies"
import { beginAct, newFighter } from "@/src/games/random-encounter/sim/fighter"
import { begin, step, type State } from "@/src/games/random-encounter/sim/rules"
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
  input: GameInput | ((state: State) => GameInput) = NO_INPUT,
): State => {
  let now = state
  for (let i = 0; i < 1200; i += 1) {
    if (isSo(now)) return now
    now = step(now, typeof input === "function" ? input(now) : input)
  }
  throw new Error(`It never came to be: ${isSo}`)
}

const PRESSED = { isDown: true, isPressed: true, isReleased: false }
export const LIGHT: GameInput = { ...NO_INPUT, primary: PRESSED }
export const HEAVY: GameInput = { ...NO_INPUT, secondary: PRESSED }

/** An enemy who does nothing, so far in front of the player. */
export const facing = (distance: number, kind: Enemy = "slime"): State => {
  const start = begin(1)
  const enemy = newFighter(kind, 1, start.player.x + distance, -1)
  return { ...start, calm: Infinity, enemies: [enemy] }
}

/** The same, but the one enemy attacks now, and nobody else does. */
export const attacking = (state: State, who = 0): State => ({
  ...state,
  enemies: state.enemies.map((each, i) =>
    i === who ? beginAct(each, HABITS[each.kind as Enemy].attack) : each,
  ),
})

/** Presses once, and steps on until the player is free again. */
export const doMove = (state: State, input: GameInput) =>
  until(step(state, input), ({ player }) => player.act === "free")

export const THROW: GameInput = { ...NO_INPUT, use: PRESSED }

/** How many steps somebody needs to see something and answer it. */
export const REACTION = 14

/** Another one who does nothing, so far from the player: less than 0 is behind. */
export const withAnother = (
  state: State,
  distance: number,
  kind: Enemy = "slime",
): State => ({
  ...state,
  enemies: [
    ...state.enemies,
    newFighter(
      kind,
      state.enemies.length + 1,
      state.player.x + distance,
      distance < 0 ? 1 : -1,
    ),
  ],
})
