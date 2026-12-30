import { ATTACKS } from "./attacks"
import { beginAct, type Fighter } from "./fighter"
import { strike } from "./hits"

/** For how long somebody is held, which is the time to choose where they go. */
const HOLD_STEPS = 18
const LIFTED = 106
/** Nothing hits them while they throw, and for a moment after it. */
const GRACE = 26

/** Keeps the one who is held over the player's head, and throws them in time. */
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
    const { x, facing } = holder
    const held = { ...each, x, height: LIFTED, vx: 0, rise: 0 }
    return isThrowing ? strike(held, ATTACKS.throw, facing) : held
  })
}
