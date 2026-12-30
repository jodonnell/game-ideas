import { placeAt, SECTOR, TURN } from "@/src/games/kaleido/sim/circle"
import { selvesAt } from "@/src/games/kaleido/sim/mirrors"
import { hits, type Shape } from "@/src/games/kaleido/sim/shapes"

const PLACES = Array.from({ length: TURN }, (_, place) => place)

/** For each step, the places at which the player or a reflection of theirs is hit. */
type Danger = readonly (readonly boolean[])[]

export const dangerIn = (
  shapes: readonly Shape[],
  stage: number,
  { from, to }: Readonly<{ from: number; to: number }>,
): Danger =>
  Array.from({ length: to - from }, (_, i) => {
    const step = from + i
    // Its points come first, so where they don't hit, none of it does.
    const near = shapes.filter((shape) =>
      hits(shape, shape.place + (shape.stones % 2 ? 0 : SECTOR / 2), step),
    )
    if (near.length === 0) return PLACES.map(() => false)
    const isHit = PLACES.map((place) =>
      near.some((shape) => hits(shape, place, step)),
    )
    return PLACES.map((place) =>
      selvesAt(place, stage).some((self) => isHit[self]),
    )
  })

/** The places at which the player is hit if they never move. */
export const placesHit = (danger: Danger): readonly number[] =>
  PLACES.filter((place) => danger.some((step) => step[place]))

/**
 * The places from which there is a way through to the end. It goes back in time, so
 * one search answers it for every place at once.
 */
export const placesWithAWay = (danger: Danger): readonly number[] => {
  const good = danger.reduceRight(
    (after, isHit) => {
      const open = PLACES.map((place) => after[place] && !isHit[place])
      return PLACES.map(
        (place) =>
          open[place] || open[placeAt(place - 1)] || open[placeAt(place + 1)],
      )
    },
    PLACES.map(() => true),
  )
  return PLACES.filter((place) => good[place])
}

/** The same danger, for someone who comes a little late, leaves early, and is unsure. */
export const withRoom = (danger: Danger, steps: number): Danger =>
  danger.map((_, i) => {
    const around = danger.slice(Math.max(0, i - steps), i + steps + 1)
    const isHit = PLACES.map((place) => around.some((each) => each[place]))
    return PLACES.map((place) =>
      [place - 1, place, place + 1].some((each) => isHit[placeAt(each)]),
    )
  })
