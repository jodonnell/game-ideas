import { describe, expect, it } from "vitest"
import { begin, step, type State } from "@/src/games/boss-order/sim/rules"
import { FLOOR, PLATFORMS } from "@/src/games/boss-order/sim/arena"
import { PLAYER } from "@/src/games/boss-order/sim/player"
import { FIELD } from "@/src/sim/field"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"

const LONG = 10 * STEPS_PER_SECOND

const right: GameInput = { ...NO_INPUT, move: { x: 1, y: 0 } }
const left: GameInput = { ...NO_INPUT, move: { x: -1, y: 0 } }

const after = (state: State, input: GameInput, steps: number) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = step(now, input)
  return now
}

const at = (state: State, x: number, y: number): State => ({
  ...state,
  player: { ...state.player, x, y },
})

describe("running", () => {
  it("goes at full speed at once, and stops at once", () => {
    const start = begin(1)
    const one = step(start, right)
    const two = step(one, right)
    expect(one.player.x).toBeGreaterThan(start.player.x)
    expect(two.player.x - one.player.x).toBeCloseTo(
      one.player.x - start.player.x,
    )
    expect(step(two, NO_INPUT).player.x).toBe(two.player.x)
  })

  it("is as fast with up or down held too, or a stick pushed partly", () => {
    const start = begin(1)
    const partly = { ...NO_INPUT, move: { x: 0.6, y: 0.6 } }
    expect(step(start, partly).player.x).toBe(step(start, right).player.x)
  })

  it("faces the way it last went", () => {
    const start = begin(1)
    expect(step(start, left).player.facing).toBe(-1)
    expect(after(step(start, left), NO_INPUT, 5).player.facing).toBe(-1)
    expect(step(start, right).player.facing).toBe(1)
  })

  it("stops at the walls", () => {
    const start = begin(1)
    expect(after(start, left, LONG).player.x).toBe(PLAYER.width / 2)
    expect(after(start, right, LONG).player.x).toBe(
      FIELD.width - PLAYER.width / 2,
    )
  })
})

describe("falling", () => {
  it("ends on the floor", () => {
    const start = at(begin(1), PLAYER.width / 2, FLOOR - 200)
    const { player } = after(start, NO_INPUT, LONG)
    expect(player.y).toBe(FLOOR)
    expect(player.isStanding).toBe(true)
  })

  it.each(PLATFORMS)("ends on the platform at $x, $y", ({ x, y, width }) => {
    const above = at(begin(1), x + width / 2, y - 50)
    expect(after(above, NO_INPUT, LONG).player.y).toBe(y)
  })

  it("begins past the edge of a platform", () => {
    const [{ x, y }] = PLATFORMS
    const { player } = after(at(begin(1), x + 10, y), left, LONG)
    expect(player.y).toBe(FLOOR)
  })
})
