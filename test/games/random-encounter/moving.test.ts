import { describe, expect, it } from "vitest"
import { begin } from "@/src/games/random-encounter/sim/rules"
import { FIELD } from "@/src/sim/field"
import { NO_INPUT } from "@/src/sim/input"
import { after, push, until } from "./hands"

describe("moving", () => {
  it("walks the way that is pushed, and stands still after", () => {
    const start = begin(1)
    const walked = after(start, push(1), 10)
    expect(walked.player.x).toBeGreaterThan(start.player.x)
    expect(after(walked, NO_INPUT, 10).player.x).toBe(walked.player.x)
  })

  it("stays in the field", () => {
    const { player } = after(begin(1), push(-1), FIELD.width)
    expect(player.x).toBeGreaterThan(0)
  })

  it("jumps with up, and lands again", () => {
    const jumping = after(begin(1), push(0, -1), 5)
    expect(jumping.player.height).toBeGreaterThan(0)
    const landed = until(jumping, ({ player }) => player.height === 0)
    expect(after(landed, NO_INPUT, 5).player.height).toBe(0)
  })

  it("jumps once for each push", () => {
    const up = push(0, -1)
    const landed = until(
      after(begin(1), up, 5),
      ({ player }) => player.height === 0,
      up,
    )
    expect(after(landed, up, 5).player.height).toBe(0)
  })

  it("jumps the way that is pushed", () => {
    const start = begin(1)
    const { player } = after(start, push(0.7, -0.7), 10)
    expect(player.height).toBeGreaterThan(0)
    expect(player.x).toBeGreaterThan(start.player.x)
  })
})
