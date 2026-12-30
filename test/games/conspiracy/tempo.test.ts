import { describe, expect, it } from "vitest"
import { BARS, BEATS_PER_BAR } from "@/src/games/conspiracy/sim/score"
import { beatAt, stepAt } from "@/src/games/conspiracy/sim/tempo"
import { STEPS_PER_SECOND } from "@/src/sim/pace"

const LAST_BEAT = BARS * BEATS_PER_BAR

describe("the tempo", () => {
  it("begins at the first beat", () => {
    expect(stepAt(0)).toBe(0)
    expect(beatAt(0)).toBe(0)
  })

  it("never slows down once the runner is off", () => {
    let last = Infinity
    for (let beat = BEATS_PER_BAR; beat < LAST_BEAT; beat += 1) {
      const steps = stepAt(beat + 1) - stepAt(beat)
      expect(steps, `beat ${beat}`).toBeLessThanOrEqual(last + 1e-9)
      last = steps
    }
  })

  it("is twice as fast at the end as at the beginning", () => {
    const first = stepAt(BEATS_PER_BAR + 1) - stepAt(BEATS_PER_BAR)
    const last = stepAt(LAST_BEAT) - stepAt(LAST_BEAT - 1)
    expect(first / last).toBeGreaterThan(2)
  })

  it("plays it all in about two and a half minutes", () => {
    const minutes = stepAt(LAST_BEAT) / STEPS_PER_SECOND / 60
    expect(minutes).toBeGreaterThan(2.25)
    expect(minutes).toBeLessThan(2.75)
  })

  it("tells the beat at any step, also after the end", () => {
    for (const beat of [0.5, 4, 77.25, 200, LAST_BEAT, LAST_BEAT + 9.5]) {
      expect(beatAt(stepAt(beat))).toBeCloseTo(beat, 9)
    }
  })
})
