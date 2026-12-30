import { describe, expect, it } from "vitest"
import { placeAt, SECTOR, TURN } from "@/src/games/kaleido/sim/circle"
import {
  covers,
  hits,
  isPast,
  type Shape,
} from "@/src/games/kaleido/sim/shapes"

const thorn: Shape = { place: 0, stones: 1, arrives: 200, speed: 3 }

/** All steps in which a shape hits a self that stays at a place. */
const hitSteps = (shape: Shape, place: number) =>
  Array.from({ length: 2 * shape.arrives }, (_, step) => step).filter((step) =>
    hits(shape, place, step),
  )
const placesHit = (shape: Shape) =>
  Array.from({ length: TURN }, (_, place) => place).filter(
    (place) => hitSteps(shape, place).length > 0,
  )

describe("a shape", () => {
  it("hits who stands in its way as it arrives, and not long before or after", () => {
    const steps = hitSteps(thorn, thorn.place)
    expect(steps).toContain(thorn.arrives)
    expect(steps[0]).toBeGreaterThan(thorn.arrives - 10)
    expect(steps.at(-1)).toBeLessThan(thorn.arrives + 20)
  })

  it("is as wide as its stones", () => {
    expect(placesHit(thorn)).toHaveLength(SECTOR + 1)
    expect(placesHit({ ...thorn, stones: 4 })).toHaveLength(4 * SECTOR + 1)
  })

  it("reaches as far to either side, also over the top of the circle", () => {
    for (const stones of [1, 2, 3]) {
      const places = placesHit({ ...thorn, stones })
      expect(places).toEqual(
        places.map((place) => placeAt(-place)).sort((a, b) => a - b),
      )
    }
  })

  it("covers just the places that it hits, from its first step to its last", () => {
    for (const stones of [1, 2, 5]) {
      const shape = { ...thorn, place: TURN - 2, stones }
      const covered = Array.from({ length: TURN }, (_, place) => place).filter(
        (place) => covers(shape, place),
      )
      expect(covered).toEqual(placesHit(shape))
    }
  })

  it("is cut in between its stones, before and behind", () => {
    const atPoint = hitSteps(thorn, thorn.place)
    const atEdge = hitSteps(thorn, thorn.place + SECTOR / 2)
    expect(atPoint[0]).toBeLessThan(atEdge[0])
    expect(atPoint.at(-1)).toBeGreaterThan(atEdge.at(-1) ?? 0)
  })

  it("is past once it can't hit any more", () => {
    const last = hitSteps(thorn, thorn.place).at(-1) ?? 0
    expect(isPast(thorn, last)).toBe(false)
    expect(isPast(thorn, last + 1)).toBe(true)
  })
})
