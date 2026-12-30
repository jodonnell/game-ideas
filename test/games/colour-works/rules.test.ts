import { describe, expect, it } from "vitest"
import {
  begin,
  outcome,
  REACH,
  ROUND_STEPS,
  step,
  type State,
} from "@/src/games/colour-works/sim/rules"
import { FIELD } from "@/src/sim/field"
import { NO_INPUT, type GameInput } from "@/src/sim/input"

const right: GameInput = { ...NO_INPUT, move: { x: 1, y: 0 } }

const after = (state: State, input: GameInput, steps: number) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = step(now, input)
  return now
}

describe("Colour Works", () => {
  it("moves the player the way they push", () => {
    const start = begin(1)
    const { player } = step(start, right)
    expect(player.x).toBeGreaterThan(start.player.x)
    expect(player.y).toBe(start.player.y)
  })

  it("keeps the player in the field", () => {
    const { player } = after(begin(1), right, ROUND_STEPS)
    expect(player.x).toBe(FIELD.width - REACH)
  })

  it("gives a point for a dot that is reached, and puts it elsewhere", () => {
    const start = begin(1)
    const there = { ...start, player: start.dot }
    const next = step(there, NO_INPUT)
    expect(next.score).toBe(start.score + 1)
    expect(next.dot).not.toEqual(start.dot)
  })

  it("puts dots elsewhere for another seed", () => {
    expect(begin(1).dot).toEqual(begin(1).dot)
    expect(begin(1).dot).not.toEqual(begin(2).dot)
  })

  it("is over once its time is up", () => {
    const start = begin(1)
    expect(outcome(after(start, NO_INPUT, ROUND_STEPS - 1))).toBeNull()
    expect(outcome(after(start, NO_INPUT, ROUND_STEPS))).toContain("0")
  })
})
