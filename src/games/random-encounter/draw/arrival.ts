import { FIELD } from "@/src/sim/field"
import type { Fighter } from "../sim/fighter"
import { arrivesAt } from "../sim/fights"

const LASTS = 20

/**
 * An enemy on their way in as a fight begins, each kind in its own way. Nothing
 * hits them before they are there.
 */
export const arriving = (fighter: Fighter, since: number): Fighter => {
  if (fighter.kind === "player") return fighter
  const { id, kind, x, height } = fighter
  const left = Math.min(1, (arrivesAt(id) - since) / LASTS)
  if (left <= 0) return fighter
  const side = Math.sign(x - FIELD.width / 2)
  // A knight drops from above, a mage floats down, and a slime bounces in.
  if (kind === "knight") return { ...fighter, height: height + left * 420 }
  if (kind === "mage") {
    return {
      ...fighter,
      height: height + left * left * 260,
      x: x + side * left * 60,
    }
  }
  const bounce = Math.abs(Math.sin(left * Math.PI * 2)) * 70
  return { ...fighter, height: height + bounce, x: x + side * left * 300 }
}
