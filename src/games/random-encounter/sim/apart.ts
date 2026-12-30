import { FIELD } from "@/src/sim/field"
import { BODIES, WALL, type Fighter } from "./fighter"

/** How far anyone is shoved aside in a step. */
const SHOVE = 6

const isInTheWay = ({ height, act }: Fighter) => height === 0 && act !== "down"

const shoved = (fighter: Fighter, by: number): Fighter => ({
  ...fighter,
  x: Math.max(WALL, Math.min(FIELD.width - WALL, fighter.x + by)),
})

/** Moves those apart who stand in each other's place. */
export const keepApart = (fighters: readonly Fighter[]): Fighter[] => {
  const now = [...fighters]
  for (let i = 0; i < now.length; i += 1) {
    for (let j = i + 1; j < now.length; j += 1) {
      const [one, other] = [now[i], now[j]]
      if (!isInTheWay(one) || !isInTheWay(other)) continue
      const room = BODIES[one.kind].half + BODIES[other.kind].half
      const overlap = room - Math.abs(other.x - one.x)
      if (overlap <= 0) continue
      const way = other.x < one.x ? -1 : 1
      const by = (Math.min(SHOVE, overlap) / 2) * way
      now[i] = shoved(one, -by)
      now[j] = shoved(other, by)
    }
  }
  return now
}
