import { ATTACKS } from "../sim/attacks"
import type { Fighter } from "../sim/fighter"
import type { State } from "../sim/rules"

/** From how near it is worth saying how to get past a shield */
const NEAR = 170

const isComing = ({ act, since, x, facing }: Fighter, player: Fighter) =>
  (act === "lunge" || act === "swing") &&
  since < ATTACKS[act].windUp + ATTACKS[act].active &&
  (player.x - x) * facing > 0

/**
 * What to do just now, for as long as it is so, until it was done once. Nobody has
 * to read anything before a fight.
 */
export const createAdvice = () => {
  let hasBlocked = false
  let hasThrown = false

  return ({ player, enemies, landed }: State): string | null => {
    hasBlocked ||= landed.some(({ on, isBlocked }) => on === 0 && isBlocked)
    hasThrown ||= enemies.some(
      ({ act, hasShield }) => act === "held" && hasShield,
    )
    const attacker = enemies.find((each) => isComing(each, player))
    if (attacker && !hasBlocked) {
      // The mark says when, by its colour.
      return `Blue: hold ${attacker.facing < 0 ? "A" : "D"} to block!`
    }
    const isShielded = enemies.some(
      ({ hasShield, x }) =>
        hasShield &&
        Math.abs(x - player.x) < NEAR &&
        (x - player.x) * player.facing > 0,
    )
    return isShielded && !attacker && !hasThrown ? "E: throw him!" : null
  }
}
