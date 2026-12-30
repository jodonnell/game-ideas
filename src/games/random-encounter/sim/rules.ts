import { FIELD } from "@/src/sim/field"
import type { GameInput } from "@/src/sim/input"
import { seedRandom } from "@/src/sim/random"
import { keepApart } from "./apart"
import { decide } from "./enemies"
import { moveOn, newFighter, type Fighter } from "./fighter"
import { landBlows, landShots } from "./hits"
import { holdOrThrow } from "./holding"
import { control, IDLE_HANDS, readHands, type Hands } from "./player"
import { flyOn, type Shot } from "./shots"

export type State = Readonly<{
  player: Fighter
  hands: Hands
  enemies: readonly Fighter[]
  shots: readonly Shot[]
  /** For how many steps more everything stops, as a blow has landed. */
  stop: number
  /** For how many steps more the enemies wait for the player to be ready. */
  calm: number
  random: number
}>

export const begin = (seed: number): State => ({
  player: newFighter("player", 0, FIELD.width / 2, 1),
  hands: IDLE_HANDS,
  enemies: [],
  shots: [],
  stop: 0,
  calm: 0,
  random: seedRandom(seed),
})

export const step = (state: State, input: GameInput): State => {
  const read = readHands(state.hands, input)
  if (state.stop > 0) return { ...state, hands: read, stop: state.stop - 1 }

  const { player, hands } = control(
    state.player,
    read,
    input,
    state.enemies,
    state.shots,
  )
  const { enemies: ready, random } =
    state.calm > 0
      ? state
      : decide(state.enemies, state.shots, player, state.random)
  const moved = keepApart(holdOrThrow([player, ...ready].map(moveOn)))
  const blows = landBlows(moved)
  const landed = landShots(blows.fighters, flyOn(state.shots, moved))
  const [nextPlayer, ...enemies] = landed.fighters
  return {
    player: nextPlayer,
    hands,
    enemies,
    shots: landed.shots,
    stop: Math.max(blows.stop, landed.stop),
    calm: Math.max(0, state.calm - 1),
    random,
  }
}

export const outcome = (_state: State): string | null => null
