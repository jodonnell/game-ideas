import { Color } from "pixi.js"
import { describe, expect, it } from "vitest"
import { paintOf } from "@/src/games/colour-works/look/paint"
import { blend, BLUE, RED, YELLOW } from "@/src/games/colour-works/sim/colour"

const seen = (...mixed: Parameters<typeof blend>[0][number][]) =>
  new Color(paintOf(blend(mixed)))

describe("how a mix looks", () => {
  it("is green for blue and yellow, as with paint", () => {
    const { red, green, blue } = seen(BLUE, YELLOW)
    expect(green).toBeGreaterThan(red)
    expect(green).toBeGreaterThan(blue)
  })

  it("is orange for red and yellow, between the two", () => {
    const { green } = seen(RED, YELLOW)
    expect(green).toBeGreaterThan(seen(RED).green)
    expect(green).toBeLessThan(seen(YELLOW).green)
  })

  it("is a dark, warm brown for all three", () => {
    const { red, green, blue } = seen(RED, YELLOW, BLUE)
    expect(red).toBeGreaterThan(green)
    expect(green).toBeGreaterThan(blue)
    expect(red).toBeLessThan(0.7)
  })
})
