import { describe, expect, it } from "vitest"
import {
  blend,
  BLUE,
  isClose,
  MOST_PARTS,
  lackOf,
  partsOf,
  RED,
  spareIn,
  YELLOW,
  type Colour,
} from "@/src/games/colour-works/sim/colour"
import { PARTS } from "@/src/games/colour-works/sim/picture"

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

describe("what a colour lacks to be another", () => {
  const LIME = blend([YELLOW, YELLOW, BLUE])
  const BROWN = blend([RED, YELLOW, BLUE])

  it("is the paint that it has too little of", () => {
    expect(lackOf(GREEN, LIME)).toEqual([YELLOW])
    expect(lackOf(BLUE, GREEN)).toEqual([YELLOW])
    expect(lackOf(YELLOW, GREEN)).toEqual([BLUE])
  })

  it("may be two paints", () => {
    expect(lackOf(RED, BROWN)).toEqual([YELLOW, BLUE])
  })

  it("leaves out what is hardly missing next to the rest", () => {
    const nearlyRed = blend([RED, RED, RED, RED, RED, RED, YELLOW])
    expect(lackOf(nearlyRed, blend([RED, YELLOW, BLUE, BLUE]))).toEqual([BLUE])
  })
})

describe("what a colour has too much of to be another", () => {
  it("is the paint that there is more of than was wanted", () => {
    const LIME = blend([YELLOW, YELLOW, BLUE])
    expect(spareIn(LIME, GREEN)).toEqual([YELLOW])
  })

  it("isn't told if something else is missing more", () => {
    const orange = blend([RED, YELLOW])
    expect(spareIn(orange, blend([RED, YELLOW, BLUE]))).toEqual([])
  })
})

describe("the parts of a colour", () => {
  it("are as many of each paint as went into it", () => {
    expect(partsOf(BLUE)).toEqual([BLUE])
    expect(partsOf(GREEN)).toEqual([YELLOW, BLUE])
    expect(partsOf(blend([YELLOW, BLUE, YELLOW]))).toEqual([
      YELLOW,
      YELLOW,
      BLUE,
    ])
  })

  it("are counted through mixes of mixes", () => {
    expect(partsOf(blend([RED, GREEN]))).toEqual([RED, RED, YELLOW, BLUE])
  })

  it("stay few enough to count, also after many mixes", () => {
    let mix: Colour = RED
    for (const paint of [BLUE, YELLOW, RED, BLUE, YELLOW, RED]) {
      mix = blend([mix, paint])
      const parts = partsOf(mix)
      expect(parts.length).toBeLessThanOrEqual(MOST_PARTS)
      expect(isClose(blend(parts), mix)).toBe(true)
    }
  })
})

describe("the colours of the picture", () => {
  /** What one more belt of a paint makes of what comes into a mixer. */
  const changes = (sides: readonly Colour[], paint: Colour) => {
    const mix = blend(sides)
    return [
      ...(sides.length < 3 ? [[...sides, paint]] : []),
      [mix, paint],
      // What there was, from two sides.
      [mix, mix, paint],
    ]
  }
  /** How many paints it takes, if one adds only what the words ask for. */
  const triesFor = (start: Colour, wants: Colour, most: number) => {
    let mixers: readonly (readonly Colour[])[] = [[start]]
    for (let tries = 0; tries <= most; tries += 1) {
      if (mixers.some((sides) => isClose(blend(sides), wants))) return tries
      mixers = mixers.flatMap((sides) =>
        lackOf(blend(sides), wants).flatMap((paint) => changes(sides, paint)),
      )
    }
    return Infinity
  }

  it.each(PARTS)("can be found by trying, from any paint: $id", ({ wants }) => {
    for (const start of [RED, YELLOW, BLUE]) {
      expect(triesFor(start, wants, 5)).toBeLessThanOrEqual(5)
    }
  })

  it("get harder from part to part", () => {
    const tries = PARTS.map(({ wants }) => triesFor(BLUE, wants, 5))
    expect(tries).toEqual(tries.toSorted((a, b) => a - b))
  })
})
