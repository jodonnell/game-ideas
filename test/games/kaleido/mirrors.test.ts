import { describe, expect, it } from "vitest"
import { placeAt, TURN } from "@/src/games/kaleido/sim/circle"
import { selvesAt } from "@/src/games/kaleido/sim/mirrors"

const QUARTER = TURN / 4

describe("the selves", () => {
  it("are one, two and then three, and no more", () => {
    const counts = [0, 1, 2, 3, 9].map((stage) => selvesAt(5, stage).length)
    expect(counts).toEqual([1, 2, 3, 3, 3])
  })

  it("begin with the player, where they are", () => {
    for (const stage of [0, 1, 2, 3, 9]) expect(selvesAt(5, stage)[0]).toBe(5)
  })

  it("are each as far behind a mirror as the player is before it", () => {
    // The first mirror stands upright, and the second one lies across it.
    expect(selvesAt(5, 1)[1]).toBe(placeAt(-5))
    expect(selvesAt(5, 2)[2]).toBe(2 * QUARTER - 5)
  })

  it("go the other way as the player turns, in every stage", () => {
    for (const stage of [1, 2, 3, 4, 5, 6]) {
      const [, ...before] = selvesAt(10, stage)
      const [, ...now] = selvesAt(11, stage)
      expect(now).toEqual(before.map((place) => placeAt(place - 1)))
    }
  })

  it("are elsewhere after each crack, as the mirrors turn", () => {
    for (const stage of [2, 3, 4, 5, 6, 7, 8]) {
      expect(selvesAt(5, stage + 1)).not.toEqual(selvesAt(5, stage))
    }
  })
})
