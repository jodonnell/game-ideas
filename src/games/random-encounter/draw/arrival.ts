import { FIELD } from "@/src/sim/field"
import type { Fighter } from "../sim/fighter"

/** The slashes open first. */
const FROM = 8
const LASTS = 20
/** One after the other */
const APART = 5

/** In which step of a fight an enemy has come to where the rules have them. */
export const arrivesAt = ({ id }: Fighter): number =>
  FROM + LASTS + (id - 1) * APART

/**
 * An enemy on their way in as a fight begins, each kind in its own way. They are
 * all there before the player can reach them.
 */
export const arriving = (fighter: Fighter, since: number): Fighter => {
  if (fighter.kind === "player") return fighter
  const left = Math.min(1, (arrivesAt(fighter) - since) / LASTS)
  if (left <= 0) return fighter
  const { kind, x, height } = fighter
  const side = Math.sign(x - FIELD.width / 2)
  // A knight drops from above, a mage floats down, and a slime bounces in.
  if (kind === "knight") return { ...fighter, height: height + left * 420 }
  if (kind === "mage") {
    const height = left * left * 260
    return { ...fighter, height, x: x + side * left * 60 }
  }
  const bounce = Math.abs(Math.sin(left * Math.PI * 2)) * 70
  return { ...fighter, height: height + bounce, x: x + side * left * 300 }
}
