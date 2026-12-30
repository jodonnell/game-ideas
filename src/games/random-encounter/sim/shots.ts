import { FIELD } from "@/src/sim/field"
import { ATTACKS, SHOT } from "./attacks"
import { BODIES, type Fighter, type Side } from "./fighter"

/** What a mage shoots. It flies straight on until it hits somebody. */
export type Shot = Readonly<{
  /** Who shot it, whom it does nothing to. */
  from: number
  x: number
  way: Side
}>

/** Moves the shots on, and adds those that are let go in this step. */
export const flyOn = (
  shots: readonly Shot[],
  fighters: readonly Fighter[],
): Shot[] => {
  const flying = shots
    .map((shot) => ({ ...shot, x: shot.x + shot.way * SHOT.speed }))
    .filter(({ x }) => x > -SHOT.radius && x < FIELD.width + SHOT.radius)
  const fresh = fighters
    .filter(({ act, since }) => act === "cast" && since === ATTACKS.cast.windUp)
    .map(({ id, x, facing, kind }) => ({
      from: id,
      x: x + facing * BODIES[kind].half,
      way: facing,
    }))
  return [...flying, ...fresh]
}
