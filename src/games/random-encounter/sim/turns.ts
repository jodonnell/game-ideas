import { ATTACKS, SHOT, type AttackName } from "./attacks"
import { attackOf, type Fighter } from "./fighter"
import type { Shot } from "./shots"

/** Between two attacks, there is this long to turn and answer the next one. */
const GAP = 20

/** From when to when something can hit the player, in steps from now. */
type Danger = Readonly<{ first: number; last: number }>

const dangerOf = (
  name: AttackName,
  since: number,
  from: Fighter,
  player: Fighter,
): Danger => {
  const { windUp, active } = ATTACKS[name]
  const flight = name === "cast" ? Math.abs(player.x - from.x) / SHOT.speed : 0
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
    .map((each) => dangerOf(each.act as AttackName, each.since, each, player)),
  ...shots.map(({ x, way }) => {
    const arrival = ((player.x - x) * way) / SHOT.speed
    return { first: arrival, last: arrival }
  }),
]

/** Whether an attack that begins now leaves the player time for all others. */
export const isTheirTurn = (
  name: AttackName,
  from: Fighter,
  enemies: readonly Fighter[],
  shots: readonly Shot[],
  player: Fighter,
): boolean => {
  const own = dangerOf(name, 0, from, player)
  return dangers(enemies, shots, player).every(
    ({ first, last }) =>
      last < 0 || own.first - last > GAP || first - own.last > GAP,
  )
}
