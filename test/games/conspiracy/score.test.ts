import { describe, expect, it } from "vitest"
import {
  BARS,
  BEATS_PER_BAR,
  harmonyAt,
  MELODY,
  ORCHESTRA,
  PARTS,
  readBar,
} from "@/src/games/conspiracy/sim/score"

const BEATS = BARS * BEATS_PER_BAR

/** What sounds in a bar, counted from 1 as in the printed score. */
const barOf = <T extends { at: number }>(tones: readonly T[], bar: number) => {
  const from = (bar - 1) * BEATS_PER_BAR
  return tones.filter(({ at }) => at >= from && at < from + BEATS_PER_BAR)
}

describe("reading a bar", () => {
  it("counts a note as half a beat, unless it says how many halves it is", () => {
    const tones = readBar("b1 c2:2 -:3 d2", 4)
    expect(tones.map(({ at, beats }) => [at, beats])).toEqual([
      [4, 0.5],
      [4.5, 1],
      [7, 0.5],
    ])
  })

  it("knows pitches by their number, with middle C as 60", () => {
    expect(readBar("c4 a4 f#3/d#4", 0).map(({ pitches }) => pitches)).toEqual([
      [60],
      [69],
      [54, 63],
    ])
  })

  it("moves by whole octaves, and hears accents", () => {
    const [plain, accented] = readBar("c4 c4>", 0, 2)
    expect(plain).toMatchObject({ pitches: [84], isAccented: false })
    expect(accented.isAccented).toBe(true)
  })
})

describe("the melody", () => {
  it("begins low, in the second bar, going up", () => {
    const [first, second] = barOf(MELODY, 2)
    expect(first).toEqual({
      at: 4,
      beats: 0.5,
      pitches: [35],
      isAccented: false,
    })
    expect(second.pitches[0]).toBeGreaterThan(first.pitches[0])
    expect(barOf(MELODY, 1)).toEqual([])
  })

  it("fills every bar of the tune, without holes or overlaps", () => {
    for (let bar = 2; bar <= 73; bar += 1) {
      const tones = barOf(MELODY, bar)
      let at = (bar - 1) * BEATS_PER_BAR
      for (const tone of tones) {
        expect(tone.at, `bar ${bar}`).toBe(at)
        at += tone.beats
      }
      expect(at, `bar ${bar}`).toBe(bar * BEATS_PER_BAR)
    }
  })

  it("ends in the last bar, on the second beat", () => {
    expect(MELODY.at(-1)?.at).toBe(BEATS - 3)
  })
})

describe("the orchestra", () => {
  it("has something to play for each part from where it joins", () => {
    for (const { name, joins } of PARTS) {
      if (name === "bassoon") continue // It plays along with the melody.
      const own = ORCHESTRA.filter(({ part }) => part === name)
      expect(own.length, name).toBeGreaterThan(0)
      expect(own[0].at, name).toBeGreaterThanOrEqual(joins)
    }
  })

  it("grows by one part at a time", () => {
    const joins = PARTS.map((part) => part.joins)
    expect(joins).toEqual([...new Set(joins)].sort((a, b) => a - b))
  })

  it("is written in the order in which it sounds", () => {
    const times = ORCHESTRA.map(({ at }) => at)
    expect(times).toEqual([...times].sort((a, b) => a - b))
  })

  it("has a harmony in every half bar", () => {
    for (let beat = 0; beat < BEATS; beat += 2) {
      expect(harmonyAt(beat).length).toBeGreaterThanOrEqual(3)
    }
  })
})
