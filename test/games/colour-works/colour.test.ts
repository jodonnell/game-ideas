import { describe, expect, it } from "vitest"
import {
  blend,
  BLUE,
  isClose,
  RED,
  YELLOW,
} from "@/src/games/colour-works/sim/colour"

const GREEN = blend([BLUE, YELLOW])

describe("a colour", () => {
  it("blends in equal parts", () => {
    expect(GREEN).toEqual({ red: 0, yellow: 1 / 2, blue: 1 / 2 })
  })

  it("has more of what there was more of", () => {
    const lime = blend([YELLOW, YELLOW, BLUE])
    expect(lime.yellow).toBeCloseTo(2 / 3)
    expect(lime.blue).toBeCloseTo(1 / 3)
  })

  it("keeps the proportions of what it was mixed from, when mixed again", () => {
    const { red, yellow, blue } = blend([RED, GREEN])
    expect(red).toBeCloseTo(1 / 2)
    expect(yellow).toBeCloseTo(1 / 4)
    expect(blue).toBeCloseTo(1 / 4)
  })

  it("is close to itself, whichever way it was mixed", () => {
    const brown = blend([RED, YELLOW, BLUE])
    const again = blend([blend([RED, brown]), blend([YELLOW, BLUE, brown])])
    expect(isClose(brown, brown)).toBe(true)
    expect(isClose(brown, again)).toBe(true)
  })

  it("isn't close to one that looks different", () => {
    expect(isClose(BLUE, GREEN)).toBe(false)
    expect(isClose(GREEN, blend([YELLOW, YELLOW, BLUE]))).toBe(false)
  })
})
