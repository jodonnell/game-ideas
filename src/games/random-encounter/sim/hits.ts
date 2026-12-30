import type { Blow } from "./attacks"
import { attackOf, beginAct, BODIES, type Fighter, type Side } from "./fighter"

const canBeHit = ({ act }: Fighter) => act !== "flung" && act !== "down"

const reaches = (from: Fighter, to: Fighter): boolean => {
  const attack = attackOf(from)
  if (!attack) return false
  const { windUp, active, reach, low, high } = attack
  if (from.since < windUp || from.since >= windUp + active) return false
  const body = BODIES[to.kind]
  const ahead = (to.x - from.x) * from.facing
  return (
    ahead > 0 &&
    ahead < reach + body.half &&
    from.height + low < to.height + body.tall &&
    from.height + high > to.height
  )
}

const strike = (target: Fighter, blow: Blow, way: Side): Fighter => ({
  ...beginAct(target, blow.lift > 0 ? "flung" : "stunned"),
  health: Math.max(0, target.health - blow.damage),
  stun: blow.stun,
  vx: way * blow.push,
  rise: blow.lift,
  // Off the floor at once, so that they don't land before they fly
  height: blow.lift > 0 ? Math.max(1, target.height) : target.height,
})

/** Lands every blow that reaches somebody, and says how long all stops for it. */
export const landBlows = (fighters: readonly Fighter[]) => {
  const now = [...fighters]
  let stop = 0
  for (let i = 0; i < now.length; i += 1) {
    for (let j = 0; j < now.length; j += 1) {
      const from = now[i]
      const to = now[j]
      const attack = attackOf(from)
      if (i === j || !attack || from.hit.includes(to.id)) continue
      if (!canBeHit(to) || !reaches(from, to)) continue
      now[i] = { ...from, hit: [...from.hit, to.id] }
      now[j] = strike(to, attack, from.facing)
      stop = Math.max(stop, attack.stop)
    }
  }
  return { fighters: now, stop }
}
