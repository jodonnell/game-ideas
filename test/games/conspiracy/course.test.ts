import { describe, expect, it } from "vitest"
import { CUES } from "@/src/games/conspiracy/sim/course"
import {
  BARS,
  BEATS_PER_BAR,
  MELODY,
  PARTS,
} from "@/src/games/conspiracy/sim/score"
import { stepAt } from "@/src/games/conspiracy/sim/tempo"

const barStart = (bar: number) => (bar - 1) * BEATS_PER_BAR
/** From here on, the player has all of the melody. */
const WHOLE_FROM = barStart(14)

describe("the course", () => {
  it("asks for each action, one new one at a time", () => {
    const firsts = (["jump", "slide", "strike"] as const).map((action) =>
      CUES.findIndex((cue) => cue.action === action),
    )
    expect(Math.min(...firsts)).toBe(0)
    expect(new Set(firsts).size).toBe(3)
    // Whatever is new has some time to itself.
    for (const first of firsts.filter((index) => index > 0)) {
      const wait = CUES[first].at - CUES[first - 1].at
      expect(wait).toBeGreaterThanOrEqual(BEATS_PER_BAR)
    }
  })

  it("has asked for all of them before there is anything to lose", () => {
    const early = CUES.filter(({ at }) => at < PARTS[0].joins)
    expect(new Set(early.map(({ action }) => action)).size).toBe(3)
  })

  it("sends something new each time at first, and never the same twice", () => {
    const early = CUES.filter(({ at }) => at < PARTS[0].joins)
    const kinds = early.map(({ kind }) => kind)
    expect(new Set(kinds).size).toBeGreaterThanOrEqual(kinds.length - 1)
    // Only what is thrown may come one after the other.
    CUES.slice(1).forEach(({ kind, action }, i) => {
      if (action !== "strike")
        expect(kind, `cue ${i + 1}`).not.toBe(CUES[i].kind)
    })
  })

  it("gives every note of the melody to one action, but for the first bars", () => {
    const given = CUES.flatMap(({ tones }) => tones)
    expect(new Set(given).size).toBe(given.length)
    expect(given.filter(({ at }) => at >= WHOLE_FROM)).toEqual(
      MELODY.filter(({ at }) => at >= WHOLE_FROM),
    )
  })

  it("begins with only some of the melody", () => {
    const early = (tones: readonly { at: number }[]) =>
      tones.filter(({ at }) => at < WHOLE_FROM).length
    const given = early(CUES.flatMap(({ tones }) => tones))
    expect(given).toBeGreaterThan(0)
    expect(given).toBeLessThan(0.75 * early(MELODY))
  })

  it("asks for an action just when its first note is due", () => {
    for (const { at, tones } of CUES) {
      if (tones.length > 0) expect(tones[0].at).toBe(at)
    }
  })

  it("lets the action before end, before it asks for another", () => {
    CUES.slice(1).forEach((cue, i) => {
      const before = CUES[i]
      expect(cue.opens, `cue ${i + 1}`).toBeGreaterThan(before.closes)
      expect(cue.opens, `cue ${i + 1}`).toBeGreaterThan(stepAt(before.until))
    })
  })

  it("leaves room on both sides of the right moment", () => {
    for (const { at, opens, closes } of CUES) {
      expect(opens).toBeLessThan(stepAt(at) - 5)
      expect(closes).toBeGreaterThan(stepAt(at) + 5)
    }
  })

  it("ends with a strike in the last bar", () => {
    const last = CUES[CUES.length - 1]
    expect(last.action).toBe("strike")
    expect(last.kind).toBe("king")
    expect(last.at).toBeGreaterThanOrEqual(barStart(BARS))
  })
})
