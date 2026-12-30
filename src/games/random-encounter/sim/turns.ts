import { ATTACKS, SHOT, type AttackName } from "./attacks"
import { attackOf, type Fighter } from "./fighter"
import type { Shot } from "./shots"

/** Between two attacks, there is this long to turn and answer the next one. */
const GAP = 20

/** From when to when something can hit the player, in steps from now. */
type Danger = Readonly<{ first: number; last: number }>

const dangerOf = ({ act, since, x }: Fighter, player: Fighter): Danger => {
  const { windUp, active } = ATTACKS[act as AttackName]
  const flight = act === "cast" ? Math.abs(player.x - x) / SHOT.speed : 0
  return {
    first: windUp - since + flight,
    last: windUp + active - since + flight,
  }
}

const dangers = (
  enemies: readonly Fighter[],
  shots: readonly Shot[],
  player: Fighter,
): Danger[] => [
  ...enemies
    .filter((each) => attackOf(each))
    .map((each) => dangerOf(each, player)),
  ...shots.map(({ x, way }) => {
    const arrival = ((player.x - x) * way) / SHOT.speed
    return { first: arrival, last: arrival }
  }),
]

/** Whether an attack that begins now leaves the player time for all others. */
export const isTheirTurn = (
  attacker: Fighter,
  enemies: readonly Fighter[],
  shots: readonly Shot[],
  player: Fighter,
): boolean => {
  const own = dangerOf(attacker, player)
  return dangers(enemies, shots, player).every(
    ({ first, last }) => own.first - last > GAP || first - own.last > GAP,
  )
}
