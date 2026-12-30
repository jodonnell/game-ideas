import { BLOCK_STOP, BODY, DAZED, type Blow } from "./attacks"
import {
  attackOf,
  beginAct,
  BODIES,
  recovering,
  type Fighter,
  type Side,
} from "./fighter"

const SAFE: ReadonlySet<Fighter["act"]> = new Set([
  "flung",
  "down",
  "hold",
  "held",
])
const canBeHit = ({ act, grace, kind }: Fighter) =>
  !SAFE.has(act) &&
  grace === 0 &&
  // Who is alone against several isn't hit again before they can do something.
  !(kind === "player" && act === "stunned")

const blocks = ({ act, facing, hasShield }: Fighter, way: Side) =>
  facing !== way && (act === "guard" || (hasShield && act !== "stunned"))

/** How fast somebody flies, at least, to knock others over. */
const FLYING = 4
const isFlying = ({ act, kind, vx }: Fighter) =>
  kind !== "player" && act === "flung" && Math.abs(vx) >= FLYING

/** Whether one's body is in the other's. */
const touches = (one: Fighter, other: Fighter): boolean => {
  const [a, b] = [BODIES[one.kind], BODIES[other.kind]]
  return (
    Math.abs(one.x - other.x) < a.half + b.half &&
    one.height < other.height + b.tall &&
    other.height < one.height + a.tall
  )
}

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

/** Puts whom the player grabs over their head: the nearest that is in reach. */
const grab = (fighters: readonly Fighter[]): readonly Fighter[] => {
  const from = fighters.find(({ act }) => act === "throw")
  if (!from) return fighters
  const [nearest] = fighters
    .filter((to) => to !== from && canBeHit(to) && reaches(from, to))
    .toSorted((a, b) => Math.abs(a.x - from.x) - Math.abs(b.x - from.x))
  if (!nearest) return fighters
  return fighters.map((each) => {
    if (each === from) return beginAct(from, "hold")
    return each === nearest ? beginAct(nearest, "held") : each
  })
}

/** Somebody after a blow that drives them the given way. */
export const strike = (target: Fighter, blow: Blow, way: Side): Fighter => ({
  ...beginAct(target, blow.lift > 0 ? "flung" : "stunned"),
  health: Math.max(0, target.health - blow.damage),
  stun: blow.stun,
  hasShield: target.hasShield && blow.lift === 0,
  vx: way * blow.push,
  rise: blow.lift,
  // Off the floor at once, so that they don't land before they fly
  height: blow.lift > 0 ? Math.max(1, target.height) : target.height,
})

/** Whoever leaps at someone bounces off them, and is dazed by a block. */
const bounced = (from: Fighter): Fighter => ({
  ...(from.isBlocked
    ? { ...beginAct(from, "stunned"), stun: DAZED }
    : recovering(from)),
  vx: -from.facing * 2,
  rise: 4,
})

/** Lands every blow that reaches somebody, and says how long all stops for it. */
export const landBlows = (fighters: readonly Fighter[]) => {
  const now = [...grab(fighters)]
  let stop = 0
  for (let i = 0; i < now.length; i += 1) {
    for (let j = 0; j < now.length; j += 1) {
      const from = now[i]
      const to = now[j]
      if (i === j || from.hit.includes(to.id) || !canBeHit(to)) continue
      if (isFlying(from) && to.kind !== "player" && touches(from, to)) {
        now[i] = {
          ...from,
          health: Math.max(0, from.health - BODY.damage),
          vx: from.vx / 2,
          hit: [...from.hit, to.id],
        }
        now[j] = strike(to, BODY, from.vx < 0 ? -1 : 1)
        stop = Math.max(stop, BODY.stop)
        continue
      }
      const attack = attackOf(from)
      if (!attack || from.act === "throw" || !reaches(from, to)) continue
      const isBlocked = blocks(to, from.facing)
      const after = { ...from, isBlocked, hit: [...from.hit, to.id] }
      now[i] = attack.leap > 0 ? bounced(after) : after
      now[j] = isBlocked
        ? { ...to, vx: (from.facing * attack.push) / 2 }
        : strike(to, attack, from.facing)
      stop = Math.max(stop, isBlocked ? BLOCK_STOP : attack.stop)
    }
  }
  return { fighters: now, stop }
}
