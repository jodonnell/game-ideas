import { describe, expect, it } from "vitest"
import { begin, step, type State } from "@/src/games/random-encounter/sim/rules"
import { FIELD } from "@/src/sim/field"
import { NO_INPUT } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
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

  it("needs a moment on the floor before the next jump", () => {
    const up = push(0, -1)
    const isDown = ({ player }: State) => player.height === 0
    const landed = until(step(begin(1), up), isDown)
    expect(after(landed, up, 3).player.height).toBe(0)
    const later = after(landed, NO_INPUT, STEPS_PER_SECOND / 2)
    expect(after(later, up, 3).player.height).toBeGreaterThan(0)
  })

  it("jumps later if it was asked for too soon after landing", () => {
    const up = push(0, -1)
    const isDown = ({ player }: State) => player.height === 0
    const landed = until(step(begin(1), up), isDown)
    const asked = step(landed, up)
    expect(asked.player.height).toBe(0)
    const later = after(asked, NO_INPUT, STEPS_PER_SECOND / 2)
    expect(later.player.height).toBeGreaterThan(0)
  })

  it("forgets a jump that was asked for high in the air", () => {
    const up = push(0, -1)
    const risen = until(step(begin(1), up), ({ player }) => player.rise <= 0)
    const landed = until(
      step(risen, up),
      ({ player }: State) => player.height === 0,
    )
    const later = after(landed, NO_INPUT, STEPS_PER_SECOND / 2)
    expect(landed.hands.wish).toBe(null)
    expect(later.player.height).toBe(0)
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
})
