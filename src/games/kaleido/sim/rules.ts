import type { GameInput } from "@/src/sim/input"
import { seedRandom } from "@/src/sim/random"
import { placeAt, TURN } from "./circle"
import { selvesAt } from "./mirrors"
import { drawStage } from "./patterns"
import { hits, isPast, type Shape } from "./shapes"
import { beatAt } from "./stages"

/** For how many steps the end of a run is shown at least. */
export const AGAIN_AFTER = 20

type Hit = Readonly<{
  /** Which of the selves was hit: 0 is the player. */
  self: number
  /** Which of the shapes hit it. */
  shape: number
}>

export type State = Readonly<{
  /** Where the player is on the circle. */
  place: number
  /** How many steps this run has lasted. It is also the time that shapes go by. */
  lasted: number
  /** All that is still to come in this stage and the next. */
  shapes: readonly Shape[]
  /** What ended the run, or null while it goes on. */
  hit: Hit | null
  /** How many steps ago that was. */
  over: number
  /** Whether the player has asked for another run since. */
  wantsAgain: boolean
  random: number
}>

const beginAt = (place: number, seed: number): State => {
  const first = drawStage(0, seed)
  const second = drawStage(1, first.random)
  return {
    place,
    lasted: 0,
    shapes: [...first.shapes, ...second.shapes],
    hit: null,
    over: 0,
    wantsAgain: false,
    random: second.random,
  }
}

/** Off the mirror, so that the first reflection is seen to be another one. */
const FIRST_PLACE = TURN / 8

export const begin = (seed: number): State =>
  beginAt(FIRST_PLACE, seedRandom(seed))

/** A stick that is pushed up or down is off to the side by up to this. */
const DRIFT = 0.2

const findHit = (
  shapes: readonly Shape[],
  selves: readonly number[],
  step: number,
): Hit | null => {
  for (const [self, place] of selves.entries()) {
    const shape = shapes.findIndex((each) => hits(each, place, step))
    if (shape >= 0) return { self, shape }
  }
  return null
}

export const step = (state: State, { move, primary }: GameInput): State => {
  if (state.hit) {
    const over = state.over + 1
    const wantsAgain = state.wantsAgain || primary.isPressed
    return wantsAgain && over >= AGAIN_AFTER
      ? beginAt(state.place, state.random)
      : { ...state, over, wantsAgain }
  }
  const lasted = state.lasted + 1
  const way = Math.abs(move.x) < DRIFT ? 0 : Math.sign(move.x)
  const place = placeAt(state.place + way)
  const { stage, beat } = beatAt(lasted)
  const next =
    beat === 0
      ? drawStage(stage + 1, state.random)
      : { shapes: [], random: state.random }
  const shapes = [
    ...state.shapes.filter((shape) => !isPast(shape, lasted)),
    ...next.shapes,
  ]
  const hit = findHit(shapes, selvesAt(place, stage), lasted)
  return { ...state, place, lasted, shapes, hit, random: next.random }
}
