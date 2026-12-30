import { describe, expect, it } from "vitest"
import { begin, step, type State } from "@/src/games/kaleido/sim/rules"
import { TURN } from "@/src/games/kaleido/sim/circle"
import { NO_INPUT, type GameInput } from "@/src/sim/input"

const right: GameInput = { ...NO_INPUT, move: { x: 1, y: 0 } }
const left: GameInput = { ...NO_INPUT, move: { x: -1, y: 0 } }

const after = (state: State, input: GameInput, steps: number) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = step(now, input)
  return now
}

describe("the player", () => {
  it("goes round clockwise to the right, and back to the left", () => {
    const start = begin(1)
    const there = step(start, right)
    expect(there.place).toBe(start.place + 1)
    expect(step(there, left).place).toBe(start.place)
  })

  it("moves in the very step that is pushed, and stops in the one that isn't", () => {
    const there = step(begin(1), right)
    expect(step(there, NO_INPUT).place).toBe(there.place)
  })

  it("comes back to where they were after a turn, either way", () => {
    const start = begin(1)
    expect(after(start, right, TURN).place).toBe(start.place)
    expect(after(start, left, TURN).place).toBe(start.place)
    expect(step(start, left).place).toBe(start.place + TURN - 1)
  })

  it("goes at one speed, however far a stick is pushed", () => {
    const start = begin(1)
    const little = { ...NO_INPUT, move: { x: 0.4, y: 0.5 } }
    expect(step(start, little).place).toBe(step(start, right).place)
  })
})
