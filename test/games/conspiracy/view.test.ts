import { Container, DOMAdapter } from "pixi.js"
import { beforeAll, describe, expect, it, vi } from "vitest"
import { CUES } from "@/src/games/conspiracy/sim/course"
import {
  begin,
  outcome,
  step,
  type State,
} from "@/src/games/conspiracy/sim/rules"
import { stepAt } from "@/src/games/conspiracy/sim/tempo"
import { createView } from "@/src/games/conspiracy/view"
import { NO_INPUT, type GameInput } from "@/src/sim/input"

// Nothing is heard here.
vi.mock("@/src/games/conspiracy/sound/performer", () => ({
  createPerformer: () => ({ onStep() {}, onFrame() {}, stop() {} }),
}))

beforeAll(() => {
  // Pixi needs a canvas only to fill something with a gradient.
  const context = {
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    translate() {},
    rotate() {},
    scale() {},
  }
  const canvas = { getContext: () => context }
  DOMAdapter.set({
    ...DOMAdapter.get(),
    createCanvas: () => canvas as never,
  })
})

const PRESSED = { isDown: true, isPressed: true, isReleased: false }
const INPUTS: Readonly<Record<string, GameInput>> = {
  jump: { ...NO_INPUT, primary: PRESSED },
  slide: { ...NO_INPUT, secondary: PRESSED },
  strike: { ...NO_INPUT, use: PRESSED },
}
const DUE = new Map(
  CUES.map(({ at, action }) => [Math.round(stepAt(at)), INPUTS[action]]),
)
const nothing = () => NO_INPUT
const onTime = (at: number) => DUE.get(at) ?? NO_INPUT

/** Now and then is enough, but for the moments at which something changes. */
const EVERY = 23
const isNew = (before: State, now: State) =>
  before.end !== now.end ||
  before.replay !== now.replay ||
  before.isOver !== now.isOver ||
  now.replay === now.steps - 1

/** Draws a run, and hearing it again, as a screen would that is very slow. */
const drawAll = (inputAt: (at: number) => GameInput) => {
  const view = createView(new Container())
  let before = begin(1)
  let restAfterEnd = 200
  while (restAfterEnd > 0) {
    const now = step(before, inputAt(before.steps + 1))
    view.onStep?.(before, now)
    if (isNew(before, now) || now.steps % EVERY === 0) {
      for (const alpha of [0, 0.5]) view.draw(before, now, alpha)
    }
    if (outcome(now) !== null) restAfterEnd -= 1
    before = now
  }
  return before
}

describe("the view", () => {
  it("can be drawn all the way for someone who is caught", () => {
    expect(drawAll(nothing).end?.isCaught).toBe(true)
  })

  it("can be drawn all the way for someone who gets out", () => {
    expect(drawAll(onTime).end?.isCaught).toBe(false)
  })
})
