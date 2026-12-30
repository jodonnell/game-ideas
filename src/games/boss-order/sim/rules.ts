import { FIELD } from "@/src/sim/field"
import type { GameInput } from "@/src/sim/input"
import { newPlayer, stepPlayer, type Player } from "./player"

export type State = Readonly<{
  player: Player
}>

export const begin = (_seed: number): State => ({
  player: newPlayer(FIELD.width / 4),
})

export const step = (state: State, input: GameInput): State => ({
  ...state,
  player: stepPlayer(state.player, input),
})

export const outcome = (_state: State): string | null => null
