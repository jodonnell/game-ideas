import { FIELD } from "@/src/sim/field"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { seedRandom } from "@/src/sim/random"
import { keepApart } from "./apart"
import { decide } from "./enemies"
import { BODIES, moveOn, newFighter, type Fighter } from "./fighter"
import { enemiesFor, LAST_FIGHT } from "./fights"
import { landBlows, landShots, type Landing } from "./hits"
import { holdOrThrow } from "./holding"
import { control, IDLE_HANDS, readHands, type Hands } from "./player"
import { flyOn, type Shot } from "./shots"

/** How long the enemies wait as a fight begins. */
const CALM = 45
/** How long it is from the end of a fight to the next, or to the outcome. */
export const AFTERWARDS = 116
/** Everything stops for longer as the last blow of a fight lands. */
export const LAST_STOP = 26
/** How much health is given back between two fights. */
const GIVEN_BACK = 30

export type State = Readonly<{
  player: Fighter
  hands: Hands
  enemies: readonly Fighter[]
  shots: readonly Shot[]
  /** The blows that landed in this step. */
  landed: readonly Landing[]
  /** Which of the fights it is, from 0. */
  fight: number
  /** For how many steps it has been decided. While it isn't, 0. */
  decided: number
  /** How many steps it took until now, or until all was decided. */
  time: number
  /** For how many steps more everything stops, as a blow has landed. */
  stop: number
  /** For how many steps more the enemies wait for the player to be ready. */
  calm: number
  random: number
}>

export const begin = (seed: number): State => ({
  player: newFighter("player", 0, FIELD.width / 2, 1),
  hands: IDLE_HANDS,
  shots: [],
  landed: [],
  fight: 0,
  decided: 0,
  time: 0,
  stop: 0,
  calm: CALM,
  ...enemiesFor(0, seedRandom(seed)),
})

const isStanding = ({ health }: Fighter) => health > 0
const isDecided = ({ player, enemies }: State) =>
  !isStanding(player) || !enemies.some(isStanding)

const nextFight = (state: State): State => {
  const fight = state.fight + 1
  const health = state.player.health + GIVEN_BACK
  return {
    ...state,
    player: {
      ...newFighter("player", 0, FIELD.width / 2, 1),
      health: Math.min(BODIES.player.health, health),
    },
    fight,
    decided: 0,
    calm: CALM,
    ...enemiesFor(fight, state.random),
  }
}

/** Moves everyone on, and lands their blows. */
const fightOn = (state: State, input: GameInput, hands: Hands): State => {
  const { shots } = state
  const standing = state.enemies.filter(isStanding)
  const next = control(state.player, hands, input, standing, shots)
  const { enemies: ready, random } =
    state.calm > 0
      ? state
      : decide(state.enemies, shots, next.player, state.random)
  const moved = keepApart(holdOrThrow([next.player, ...ready].map(moveOn)))
  const blows = landBlows(moved)
  const hits = landShots(blows.fighters, flyOn(shots, moved))
  const [player, ...enemies] = hits.fighters
  return {
    ...state,
    player,
    hands: next.hands,
    enemies,
    shots: hits.shots,
    landed: [...blows.landed, ...hits.landed],
    stop: Math.max(blows.stop, hits.stop),
    calm: Math.max(0, state.calm - 1),
    random,
  }
}

export const step = (state: State, input: GameInput): State => {
  const wasDecided = isDecided(state)
  const time = state.time + (wasDecided ? 0 : 1)
  const hands = readHands(state.hands, input)
  if (state.stop > 0) {
    return { ...state, hands, time, landed: [], stop: state.stop - 1 }
  }

  // Once it is decided, there is nothing left to do but to pose.
  const fought = wasDecided
    ? fightOn(state, NO_INPUT, { ...hands, wish: null })
    : fightOn(state, input, hands)
  const next = { ...fought, time }
  if (!isDecided(next)) return next
  if (!wasDecided) return { ...next, decided: 1, shots: [], stop: LAST_STOP }
  const isMore = isStanding(next.player) && next.fight < LAST_FIGHT
  return isMore && next.decided >= AFTERWARDS
    ? nextFight(next)
    : { ...next, decided: next.decided + 1 }
}

export const outcome = (state: State): string | null => {
  const { player, fight, decided, time } = state
  if (decided < AFTERWARDS / 2) return null
  const seconds = (time / STEPS_PER_SECOND).toFixed(1)
  if (!isStanding(player)) {
    return `Beaten in fight ${fight + 1}, after ${seconds} seconds`
  }
  return fight === LAST_FIGHT ? `All three won, in ${seconds} seconds` : null
}
