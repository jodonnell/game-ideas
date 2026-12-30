import { describe, expect, it } from "vitest"
import { ATTACKS } from "@/src/games/random-encounter/sim/attacks"
import { step } from "@/src/games/random-encounter/sim/rules"
import { NO_INPUT } from "@/src/sim/input"
import {
  after,
  attacking,
  facing,
  HEAVY,
  LIGHT,
  push,
  until,
  withAnother,
} from "./hands"

describe("what is told of the blows that land", () => {
  it("says whose, on whom, and whether it was blocked", () => {
    const hit = until(
      step(facing(70), HEAVY),
      ({ landed }) => landed.length > 0,
    )
    expect(hit.landed).toMatchObject([
      { how: "heavy", by: 0, on: 1, isBlocked: false },
    ])
    expect(step(hit, NO_INPUT).landed).toEqual([])
    const blocked = until(
      attacking(facing(150)),
      ({ landed }) => landed.length > 0,
      push(-1),
    )
    expect(blocked.landed).toMatchObject([
      { how: "lunge", by: 1, on: 0, isBlocked: true },
    ])
  })

  it("says whether it stopped them, also if they hit in the same step", () => {
    // What lands in the step of the first blow, pressed so long into a lunge
    const landedAt = (since: number) => {
      const start = after(attacking(facing(70)), NO_INPUT, since)
      return until(step(start, LIGHT), ({ landed }) => landed.length > 0).landed
    }
    expect(landedAt(0)).toMatchObject([{ isShrugged: false }])
    const all = Array.from({ length: ATTACKS.lunge.windUp }, (_, i) => i)
    const both = all.map(landedAt).filter(({ length }) => length > 1)
    expect(both.length).toBeGreaterThan(0)
    for (const landed of both) {
      expect(landed.find(({ by }) => by === 0)?.isShrugged).toBe(true)
    }
  })

  it("tells of somebody who flies into another", () => {
    const start = withAnother(facing(70), 200)
    const flown = until(step(start, HEAVY), ({ landed }) =>
      landed.some(({ how }) => how === "body"),
    )
    expect(flown.landed).toMatchObject([{ by: 1, on: 2 }])
  })
})
