import { ATTACKS } from "./attacks"
import { beginAct, type Fighter } from "./fighter"
import { strike } from "./hits"

/** For how long somebody is held, which is the time to choose where they go. */
const HOLD_STEPS = 18
const LIFTED = 106
/** In so many steps they are up there. */
const LIFT_STEPS = 6
/** Nothing hits them while they throw, and for a moment after it. */
const GRACE = 26

/** Lifts the one who is held over the player's head, and throws them in time. */
export const holdOrThrow = (fighters: readonly Fighter[]): Fighter[] => {
  const holder = fighters.find(({ act }) => act === "hold")
  if (!holder) return [...fighters]
  const isThrowing = holder.since >= HOLD_STEPS
  return fighters.map((each) => {
    if (each === holder)
      return isThrowing
        ? { ...beginAct(holder, "letGo"), grace: GRACE }
        : holder
    if (each.act !== "held") return each
    const { facing } = holder
    const share = Math.min(1, holder.since / LIFT_STEPS)
    const x = each.x + (holder.x - each.x) * share
    const held = { ...each, x, height: LIFTED * share, vx: 0, rise: 0 }
    return isThrowing ? strike(held, ATTACKS.throw, facing) : held
  })
}
