import { FIELD } from "@/src/sim/field"
import type { GameInput } from "@/src/sim/input"
import { keepApart } from "./apart"
import { moveOn, newFighter, type Fighter } from "./fighter"
import { landBlows } from "./hits"
import { holdOrThrow } from "./holding"
import { control, IDLE_HANDS, readHands, type Hands } from "./player"

export type State = Readonly<{
  player: Fighter
  hands: Hands
  enemies: readonly Fighter[]
  /** For how many steps more everything stops, as a blow has landed. */
  stop: number
}>

export const begin = (_seed: number): State => ({
  player: newFighter("player", 0, FIELD.width / 2, 1),
  hands: IDLE_HANDS,
  enemies: [],
  stop: 0,
})

export const step = (state: State, input: GameInput): State => {
  const read = readHands(state.hands, input)
  if (state.stop > 0) return { ...state, hands: read, stop: state.stop - 1 }

  const { player, hands } = control(state.player, read, input, state.enemies)
  const moved = keepApart(holdOrThrow([player, ...state.enemies].map(moveOn)))
  const { fighters, stop } = landBlows(moved)
  const [nextPlayer, ...enemies] = fighters
  return { player: nextPlayer, hands, enemies, stop }
}

export const outcome = (_state: State): string | null => null
