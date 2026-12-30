import { ATTACKS } from "@/src/games/random-encounter/sim/attacks"
import {
  attackOf,
  type Fighter,
} from "@/src/games/random-encounter/sim/fighter"
import type { State } from "@/src/games/random-encounter/sim/rules"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { HEAVY, LIGHT, push, THROW } from "./hands"

/** How long before a blow lands this player answers it, if nothing else is said */
const REACTS = 14
const WIDE = 330

const isComing = (from: Fighter, { player }: State, reacts: number) => {
  const attack = attackOf(from)
  if (!attack || from.act === "cast") return false
  const ahead = (player.x - from.x) * from.facing
  return (
    from.since > attack.windUp - reacts &&
    from.since < attack.windUp + attack.active &&
    ahead > 0 &&
    ahead < (attack.dash > 0 ? WIDE : attack.reach + 60)
  )
}

const toward = (x: number, input: GameInput = NO_INPUT): GameInput => ({
  ...input,
  move: push(Math.sign(x)).move,
})

/** Plays the way somebody would who has understood it. Only by input. */
export const playWell = (state: State, reacts = REACTS): GameInput => {
  const { player, enemies, shots, stop } = state
  const standing = enemies.filter(({ health }) => health > 0)
  if (stop > 0 || standing.length === 0) return NO_INPUT

  const attacker = enemies.find((each) => isComing(each, state, reacts))
  if (attacker) return push(attacker.facing)
  const shot = shots.find(
    ({ x, way }) => (player.x - x) * way > 0 && Math.abs(player.x - x) < 130,
  )
  if (shot) return push(shot.way)

  const away = ({ x }: Fighter) => Math.abs(x - player.x)
  const [target] = standing
    .filter(({ act }) => act !== "down" && act !== "flung" && act !== "held")
    .toSorted((a, b) => away(a) - away(b))
  const other = standing.find((each) => each !== target && away(each) > 0)
  // They are thrown at somebody, if there is somebody else.
  if (player.act === "hold") return toward(other ? other.x - player.x : 1)
  if (!target) return NO_INPUT

  const side = target.x - player.x
  if (target.hasShield || standing.length > 2) {
    return away(target) < 80 ? toward(side, THROW) : toward(side)
  }
  if (away(target) > ATTACKS.light.reach + 10) return toward(side)
  const isLast = player.act === "light" && state.hands.lights >= 3
  return toward(side, isLast ? HEAVY : LIGHT)
}
