import { attackOf, BODIES, type Fighter, type Side } from "./fighter"

/** Holding away turns into a block this long before a blow would land. */
const GUARD_STEPS = 12

/** In how many steps an attack lands on them where they stand, if it does. */
const landsIn = (from: Fighter, to: Fighter): number => {
  const attack = attackOf(from)
  if (!attack || from.hit.includes(to.id)) return Infinity
  const { windUp, active, reach, dash } = attack
  const ahead = (to.x - from.x) * from.facing
  const left = windUp + active - Math.max(windUp, from.since)
  if (ahead <= 0 || left <= 0) return Infinity
  const gap = Math.max(0, ahead - reach - BODIES[to.kind].half)
  if (gap > dash * left) return Infinity
  const wait = Math.max(0, windUp - from.since)
  return wait + (gap > 0 ? gap / dash : 0)
}

/** Whether something going the given way is about to hit the player. */
export const isThreatened = (
  player: Fighter,
  way: Side,
  enemies: readonly Fighter[],
): boolean =>
  enemies.some(
    (each) => each.facing === way && landsIn(each, player) <= GUARD_STEPS,
  )
