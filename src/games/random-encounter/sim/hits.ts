import {
  ATTACKS,
  BLOCK_STOP,
  BODY,
  DAZED,
  SHOT,
  type AttackName,
  type Blow,
} from "./attacks"
import {
  attackOf,
  beginAct,
  BODIES,
  isSteady,
  recovering,
  type Fighter,
  type Side,
} from "./fighter"
import type { Shot } from "./shots"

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
  facing !== way && (act === "guard" || hasShield)

const isFlying = ({ act, kind }: Fighter) =>
  kind !== "player" && act === "flung"

const LAST_LIFT = 7

/** Whoever is thrown takes those along too who are this far under them. */
const UNDER = 50

/** Whether one who flies gets the other. */
const touches = (one: Fighter, other: Fighter): boolean => {
  const [a, b] = [BODIES[one.kind], BODIES[other.kind]]
  return (
    Math.abs(one.x - other.x) < a.half + b.half &&
    one.height < other.height + b.tall + UNDER &&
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
    .filter((to) => canBeHit(to) && !isSteady(to) && reaches(from, to))
    .toSorted((a, b) => Math.abs(a.x - from.x) - Math.abs(b.x - from.x))
  if (!nearest) return fighters
  return fighters.map((each) => {
    if (each === from) return beginAct(from, "hold")
    return each === nearest ? beginAct(nearest, "held") : each
  })
}

/** A blow that has just landed. */
export type Landing = Readonly<{
  how: AttackName | "body"
  by: number
  on: number
  x: number
  height: number
  way: Side
  isBlocked: boolean
  /** It hurt them, but they go on with their attack. */
  isShrugged: boolean
}>

/** Where one's blow lands: in the middle of the other, chest-high. */
const landing = (
  how: Landing["how"],
  by: number,
  to: Fighter,
  way: Side,
  isBlocked = false,
): Landing => {
  const isShrugged =
    how !== "body" && !isBlocked && to.health > 0 && isSteady(to)
  const { tall } = BODIES[to.kind]
  const height = to.height + tall * 0.6
  return { how, by, on: to.id, x: to.x, height, way, isBlocked, isShrugged }
}

/** Somebody after a blow that drives them the given way. */
export const strike = (target: Fighter, blow: Blow, way: Side): Fighter => {
  const health = Math.max(0, target.health - blow.damage)
  if (health > 0 && blow !== BODY && isSteady(target)) {
    return { ...target, health }
  }
  // The last blow knocks anybody off their feet.
  const lift = health > 0 ? blow.lift : Math.max(LAST_LIFT, blow.lift)
  return {
    ...beginAct(target, lift > 0 ? "flung" : "stunned"),
    health,
    stun: blow.stun,
    hasShield: target.hasShield && lift === 0,
    vx: way * blow.push,
    rise: lift,
    // Off the floor at once, so that they don't land before they fly
    height: lift > 0 ? Math.max(1, target.height) : target.height,
  }
}

/** What comes of a blow for somebody who may block it. */
const strikeOrBlock = (target: Fighter, blow: Blow, way: Side) =>
  blocks(target, way)
    ? {
        fighter: { ...target, vx: (way * blow.push) / 2 },
        isBlocked: true,
        stop: BLOCK_STOP,
      }
    : { fighter: strike(target, blow, way), isBlocked: false, stop: blow.stop }

/** Whoever leaps at someone bounces off them, and is dazed by a block. */
const bounced = (from: Fighter): Fighter => ({
  ...(from.isBlocked
    ? { ...beginAct(from, "stunned"), stun: DAZED }
    : recovering(from)),
  vx: -from.facing * 2,
  rise: 4,
})

/** Lands every blow that reaches somebody. */
export const landBlows = (fighters: readonly Fighter[]) => {
  const now = [...grab(fighters)]
  const landed: Landing[] = []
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
          hit: [...from.hit, to.id],
        }
        const way = from.vx < 0 ? -1 : 1
        now[j] = strike(to, BODY, way)
        landed.push(landing("body", from.id, to, way))
        stop = Math.max(stop, BODY.stop)
        continue
      }
      const attack = attackOf(from)
      const isDirect = from.act !== "throw" && from.act !== "cast"
      if (!attack || !isDirect || !reaches(from, to)) continue
      const struck = strikeOrBlock(to, attack, from.facing)
      const { isBlocked } = struck
      // It is blocked only if nobody took it.
      const hasHit = from.hit.length > 0 && !from.isBlocked
      const after = {
        ...from,
        isBlocked: isBlocked && !hasHit,
        hit: [...from.hit, to.id],
      }
      now[i] = attack.leap > 0 ? bounced(after) : after
      now[j] = struck.fighter
      const how = from.act as AttackName
      landed.push(landing(how, from.id, struck.fighter, from.facing, isBlocked))
      stop = Math.max(stop, struck.stop)
    }
  }
  return { fighters: now, landed, stop }
}

/** A shot hits nobody whom it has passed: nothing could be done about that. */
const isShotIn = (shot: Shot, { kind, x, height }: Fighter): boolean =>
  (x - shot.x) * shot.way > 0 &&
  Math.abs(shot.x - x) < BODIES[kind].half + SHOT.radius &&
  SHOT.height + SHOT.radius > height &&
  SHOT.height - SHOT.radius < height + BODIES[kind].tall

/** Lands each shot on the first one that it gets to, who may be another enemy. */
export const landShots = (
  fighters: readonly Fighter[],
  shots: readonly Shot[],
) => {
  const now = [...fighters]
  const landed: Landing[] = []
  let stop = 0
  const flying = shots.filter((shot) => {
    const who = now.findIndex(
      (each) => each.id !== shot.from && canBeHit(each) && isShotIn(shot, each),
    )
    if (who < 0) return true
    const struck = strikeOrBlock(now[who], ATTACKS.cast, shot.way)
    now[who] = struck.fighter
    stop = Math.max(stop, struck.stop)
    const { from, way } = shot
    landed.push(landing("cast", from, now[who], way, struck.isBlocked))
    return false
  })
  return { fighters: now, shots: flying, landed, stop }
}
