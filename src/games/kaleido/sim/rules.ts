import type { GameInput } from "@/src/sim/input"
import { placeAt } from "./circle"

export type State = Readonly<{
  /** Where the player is on the circle. */
  place: number
}>

export const begin = (_seed: number): State => ({ place: 0 })

export const step = (state: State, { move }: GameInput): State => ({
  place: placeAt(state.place + Math.sign(move.x)),
})
