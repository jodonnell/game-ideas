import { placeAt, TURN } from "./circle"

const QUARTER = TURN / 4

/**
 * How far the pair of mirrors is turned in each stage from the third on, over and
 * over. A quarter further they would be the same two again.
 */
const TURNS = [0, 9, 3, 12, 6, 15]

/** The place of a mirror's upper end in each stage, for all mirrors there are. */
export const mirrorsAt = (stage: number): readonly number[] => {
  if (stage === 0) return []
  if (stage === 1) return [0]
  const turned = TURNS[(stage - 2) % TURNS.length]
  return [turned, turned + QUARTER]
}

/** Where all selves are: the player, and then their reflection in each mirror. */
export const selvesAt = (place: number, stage: number): readonly number[] => [
  place,
  ...mirrorsAt(stage).map((mirror) => placeAt(2 * mirror - place)),
]
