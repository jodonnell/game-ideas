import {
  begin,
  isOver,
  step,
  type State,
} from "@/src/games/boss-order/sim/rules"
import { NO_INPUT, type Button, type GameInput } from "@/src/sim/input"

const PRESSED: Button = { isDown: true, isPressed: true, isReleased: false }
const HELD: Button = { isDown: true, isPressed: false, isReleased: false }
const TAPPED: Button = { isDown: false, isPressed: true, isReleased: true }

export const run = (way: number): GameInput => ({
  ...NO_INPUT,
  move: { x: way, y: 0 },
})
export const jump: GameInput = { ...NO_INPUT, primary: PRESSED }
export const holdJump: GameInput = { ...NO_INPUT, primary: HELD }
export const tapJump: GameInput = { ...NO_INPUT, primary: TAPPED }
export const shoot: GameInput = { ...NO_INPUT, use: HELD }
export const tapShot: GameInput = { ...NO_INPUT, use: TAPPED }

export const after = (state: State, input: GameInput, steps: number) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = step(now, input)
  return now
}

/** A fight in which the boss never comes. */
export const alone = (): State => {
  const start = begin(1)
  return { ...start, boss: { ...start.boss, stepsLeft: Infinity } }
}

/** A fight in which the boss has come in, and rests. */
export const begun = (seed = 1): State => {
  let now = begin(seed)
  while (now.boss.act === "enter") now = step(now, NO_INPUT)
  return now
}

/** The same fight with one of them nearly beaten. */
export const nearlyWon = (): State => {
  const start = begun()
  return { ...start, boss: { ...start.boss, health: 1 } }
}

export const untilOver = (state: State, input: GameInput) => {
  let now = state
  while (!isOver(now)) now = step(now, input)
  return now
}
