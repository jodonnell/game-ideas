import { describe, expect, it } from "vitest"
import { distance, SECTOR, TURN } from "@/src/games/kaleido/sim/circle"
import { selvesAt } from "@/src/games/kaleido/sim/mirrors"
import {
  AGAIN_AFTER,
  begin,
  step,
  type State,
} from "@/src/games/kaleido/sim/rules"
import { isPast } from "@/src/games/kaleido/sim/shapes"
import { BAR_BEATS, stageAt, stageStart } from "@/src/games/kaleido/sim/stages"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { dangerIn, placesWithAWay } from "./wayThrough"

const right: GameInput = { ...NO_INPUT, move: { x: 1, y: 0 } }
const left: GameInput = { ...NO_INPUT, move: { x: -1, y: 0 } }

const again: GameInput = {
  ...NO_INPUT,
  primary: { isDown: true, isPressed: true, isReleased: false },
}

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
    const atTop = { ...start, place: 0 }
    expect(step(atTop, left).place).toBe(TURN - 1)
  })

  it("goes at one speed, however far a stick is pushed", () => {
    const start = begin(1)
    const little = { ...NO_INPUT, move: { x: 0.4, y: 0.5 } }
    expect(step(start, little).place).toBe(step(start, right).place)
  })

  it("stays where they are if a stick is pushed up and only drifts to the side", () => {
    const start = begin(1)
    const up = { ...NO_INPUT, move: { x: 0.05, y: -0.9 } }
    expect(step(start, up).place).toBe(start.place)
  })
})

/** The step in which a player who never moves is hit. */
const untilHit = (start: State) => {
  let now = start
  while (now.hit === null) now = step(now, NO_INPUT)
  return now
}

describe("a run", () => {
  it("begins with the first reflection apart from the player, before any danger", () => {
    const { place, shapes } = begin(1)
    const [self, reflection] = selvesAt(place, 1)
    expect(distance(self, reflection)).toBeGreaterThan(2 * SECTOR)
    for (const { arrives } of shapes) {
      expect(arrives).toBeGreaterThan(stageStart(1))
    }
  })

  it("counts the steps that the player lasts", () => {
    const start = begin(1)
    expect(start.lasted).toBe(0)
    expect(after(start, NO_INPUT, 30).lasted).toBe(30)
  })

  it("ends as a shape hits, and says which one and which self", () => {
    const { hit, shapes, lasted } = untilHit(begin(1))
    expect(shapes[hit?.shape ?? -1]).toBeDefined()
    expect(hit?.self).toBeLessThan(2)
    const later = after(untilHit(begin(1)), right, 60)
    expect(later).toMatchObject({ hit, lasted, place: begin(1).place })
  })

  it("ends as well if it is only a reflection that is hit", () => {
    for (const [stage, self] of [
      [1, 1],
      [2, 1],
      [2, 2],
    ]) {
      const start = begin(1)
      const lasted = stageStart(stage) + 1
      const place = selvesAt(start.place, stage)[self]
      const stone = { place, stones: 1, arrives: lasted + 1, speed: 3 }
      const now = step({ ...start, lasted, shapes: [stone] }, NO_INPUT)
      expect(now.hit).toEqual({ self, shape: 0 })
    }
  })

  it("begins again with the main button", () => {
    const over = after(untilHit(begin(1)), NO_INPUT, AGAIN_AFTER)
    const next = step(over, again)
    expect(next.hit).toBeNull()
    expect(next.lasted).toBe(0)
    expect(next.place).toBe(over.place)
    expect(next.shapes).not.toEqual(over.shapes)
  })

  it("begins again in under half a second, even if the button came too early", () => {
    const early = step(untilHit(begin(1)), again)
    expect(early.hit).not.toBeNull()
    const next = after(early, NO_INPUT, AGAIN_AFTER)
    expect(next.hit).toBeNull()
    expect(AGAIN_AFTER).toBeLessThan(STEPS_PER_SECOND / 2)
  })

  it("is not begun again by a button that is only held", () => {
    const held = { isDown: true, isPressed: false, isReleased: false }
    const over = untilHit(begin(1))
    const later = after(over, { ...NO_INPUT, primary: held }, 2 * AGAIN_AFTER)
    expect(later.hit).toEqual(over.hit)
  })

  it("is not begun again by the main button while it goes on", () => {
    expect(after(begin(1), again, 30).lasted).toBe(30)
  })

  it("is the same with the same seed, and another with another", () => {
    expect(begin(1)).toEqual(begin(1))
    expect(begin(1).shapes).not.toEqual(begin(2).shapes)
  })

  it("begins gently, with more than half of the circle open", () => {
    const gentle = stageStart(1) + stageAt(1).beatSteps * 4 * BAR_BEATS
    for (const seed of [1, 2, 3, 4, 5]) {
      const rows = new Map<number, number>()
      for (const { arrives, stones } of begin(seed).shapes) {
        if (arrives >= gentle) continue
        rows.set(arrives, (rows.get(arrives) ?? 0) + stones)
      }
      expect(rows.size).toBe(6)
      for (const stones of rows.values()) {
        expect(stones * SECTOR).toBeLessThan(TURN / 2)
      }
    }
  })

  it("has a way through for all selves, for a minute and more", () => {
    for (const seed of [1, 2, 3]) {
      let now: State = { ...begin(seed), hit: null }
      for (let stage = 0; stage < 8; stage += 1) {
        const [from, to] = [stageStart(stage), stageStart(stage + 1)]
        const isIn = now.shapes.some(
          ({ arrives }) => arrives > from && arrives < to,
        )
        expect(isIn).toBe(stage > 0)
        const danger = dangerIn(now.shapes, stage, { from, to })
        expect(placesWithAWay(danger)).toHaveLength(TURN)
        while (now.lasted < to) now = { ...step(now, NO_INPUT), hit: null }
      }
    }
  })
})

describe("a crack", () => {
  const { shapes } = begin(1)

  it("gives a moment without danger to find the new self", () => {
    for (const shape of shapes) {
      const stage = shape.arrives < stageStart(1) ? 0 : 1
      expect(shape.arrives).toBeGreaterThan(
        stageStart(stage) + 1.5 * STEPS_PER_SECOND,
      )
      expect(isPast(shape, stageStart(stage + 1))).toBe(true)
    }
  })
})
