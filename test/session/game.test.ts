import type { Container } from "pixi.js"
import { describe, expect, it, vi } from "vitest"
import { defineGame } from "@/src/session/game"
import { NO_INPUT, type GameInput } from "@/src/sim/input"

const pressing: GameInput = {
  ...NO_INPUT,
  primary: { isDown: true, isPressed: true, isReleased: false },
}

/** It counts presses, and is won at two of them. */
const startCounting = (staysOpen = false) => {
  const view = { draw: vi.fn(), onStep: vi.fn() }
  const step = vi.fn((count: number, input: GameInput) =>
    input.primary.isPressed ? count + 1 : count,
  )
  const game = defineGame<number>({
    title: "Counting",
    pitch: "",
    controls: "",
    staysOpen,
    begin: (seed) => seed,
    step,
    outcome: (count) => (count === 2 ? "Won" : null),
    createView: () => view,
  })
  return { view, step, run: game.start({} as Container, 0) }
}

describe("a run of a game", () => {
  it("begins with its seed, before any step", () => {
    const { run, view } = startCounting()
    run.draw(0.5)
    expect(view.draw).toHaveBeenCalledWith(0, 0, 0.5)
  })

  it("draws between the last two steps", () => {
    const { run, view } = startCounting()
    run.step(pressing)
    run.draw(0.25)
    expect(view.draw).toHaveBeenCalledWith(0, 1, 0.25)
  })

  it("tells the view of each step once, for sounds and effects", () => {
    const { run, view } = startCounting()
    run.step(pressing)
    run.step(NO_INPUT)
    expect(view.onStep.mock.calls).toEqual([
      [0, 1],
      [1, 1],
    ])
  })

  it("goes on without the player once it is over, and stays over", () => {
    const { run, step } = startCounting()
    run.step(pressing)
    expect(run.outcome()).toBeNull()
    run.step(pressing)
    expect(run.outcome()).toBe("Won")
    run.step(pressing)
    expect(step).toHaveBeenLastCalledWith(2, NO_INPUT)
    expect(run.outcome()).toBe("Won")
  })

  it("still gives the player's input to one that stays open", () => {
    const { run, step } = startCounting(true)
    for (let i = 0; i < 3; i += 1) run.step(pressing)
    expect(step).toHaveBeenLastCalledWith(2, pressing)
    expect(run.outcome()).toBe("Won")
  })
})
