import { FIELD } from "@/src/sim/field"
import { ATTACKS, STEADY, type AttackName } from "./attacks"

export type Side = -1 | 1
export type Kind = "player" | "slime" | "knight" | "mage"

/** What someone is in the middle of. */
type Act =
  | AttackName
  | "free"
  /** Blocks what comes from the side they face. */
  | "guard"
  /** Hurt, but standing. */
  | "stunned"
  /** Knocked off their feet, and in the air. */
  | "flung"
  | "down"
  /** Has somebody over their head. */
  | "hold"
  | "held"
  /** Has just come down from a kick that hit nobody. */
  | "landing"
  /** Has just thrown somebody. */
  | "letGo"

/** Someone in a fight. Their place is between their feet. */
export type Fighter = Readonly<{
  id: number
  kind: Kind
  health: number
  x: number
  /** How far they are above the floor, upwards. */
  height: number
  /** How far they go in a step. */
  vx: number
  rise: number
  facing: Side
  act: Act
  /** For how many steps they have been in the middle of it. Less than 0 while `slow`. */
  since: number
  /** For how long they are stunned. */
  stun: number
  /** Whom their attack has hit already. */
  hit: readonly number[]
  /** Their attack ran into a block, so it leads into nothing. */
  isBlocked: boolean
  /** Stops all that comes from the front, until they are off their feet. */
  hasShield: boolean
  /** For how long nothing can hit them. */
  grace: number
  /** How long an enemy waits until their next attack. */
  rest: number
  /** How much longer than others an enemy winds up. */
  slow: number
}>

export const BODIES: Readonly<
  Record<Kind, Readonly<{ health: number; half: number; tall: number }>>
> = {
  player: { health: 100, half: 34, tall: 100 },
  slime: { health: 100, half: 38, tall: 56 },
  knight: { health: 80, half: 30, tall: 116 },
  mage: { health: 50, half: 24, tall: 104 },
}

/** How close to the walls anyone can get. */
export const WALL = 275
const GRAVITY = 0.8
/** How much of their speed is left after a step in which they don't walk. */
const SLIDE = 0.82
const DOWN_STEPS = 26
const LET_GO_STEPS = 14
const LANDING_STEPS = 13
/** Nothing hits the player for this long once they are up again. */
const GRACE = 36
/** And enemies for only a moment */
const GET_UP = 10
/** How much of their speed is left to those who fly into a wall. */
const BOUNCE = -0.4

export const newFighter = (
  kind: Kind,
  id: number,
  x: number,
  facing: Side,
): Fighter => ({
  id,
  kind,
  health: BODIES[kind].health,
  x,
  height: 0,
  vx: 0,
  rise: 0,
  facing,
  act: "free",
  since: 0,
  stun: 0,
  hit: [],
  isBlocked: false,
  hasShield: kind === "knight",
  grace: 0,
  rest: 0,
  slow: 0,
})

export const beginAct = (fighter: Fighter, act: Act): Fighter => ({
  ...fighter,
  act,
  since: 0,
  hit: [],
  isBlocked: false,
})

export const attackOf = ({ act }: Fighter) =>
  act in ATTACKS ? ATTACKS[act as AttackName] : null

const stepsOf = (fighter: Fighter): number => {
  const attack = attackOf(fighter)
  if (attack) return attack.windUp + attack.active + attack.recover
  if (fighter.act === "stunned") return fighter.stun
  // Whoever is beaten stays down.
  if (fighter.act === "down") return fighter.health > 0 ? DOWN_STEPS : Infinity
  if (fighter.act === "landing") return LANDING_STEPS
  if (fighter.act === "letGo") return LET_GO_STEPS
  return Infinity
}

/** Somebody whose attack hits no more, as it has landed or missed. */
export const recovering = (fighter: Fighter): Fighter => {
  const attack = attackOf(fighter)
  if (!attack) return fighter
  const over = attack.windUp + attack.active
  return { ...fighter, since: Math.max(fighter.since, over) }
}

const freed = (fighter: Fighter): Fighter => {
  const wasHurt = fighter.act === "stunned" || fighter.act === "down"
  const free = beginAct(fighter, "free")
  if (fighter.kind === "player" && wasHurt) return { ...free, grace: GRACE }
  // Whoever was hurt wants to get even.
  if (fighter.act === "down") return { ...free, grace: GET_UP, rest: 0 }
  return wasHurt ? { ...free, rest: 0 } : free
}

/** Whether an enemy goes through with their attack, whatever blow lands. */
export const isSteady = (fighter: Fighter): boolean => {
  const attack = attackOf(fighter)
  if (!attack || fighter.kind === "player") return false
  const { windUp, active } = attack
  const { since } = fighter
  return since >= windUp - STEADY && since < windUp + active
}

/** Leaps, if that is how their attack is done and it is wound up. */
const leaping = (fighter: Fighter): Fighter => {
  const attack = attackOf(fighter)
  return attack && attack.leap > 0 && fighter.since === attack.windUp
    ? { ...fighter, vx: fighter.facing * attack.dash, rise: attack.leap }
    : fighter
}

/** Whether they are still in the air so many steps from now. */
export const staysUp = ({ height, rise }: Fighter, steps: number): boolean =>
  height + steps * rise - (GRAVITY * steps * (steps - 1)) / 2 > 0

/** Goes on for a step with what they were doing, and the way they were going. */
export const moveOn = (current: Fighter): Fighter => {
  const fighter = leaping(current)
  const x = Math.max(WALL, Math.min(FIELD.width - WALL, fighter.x + fighter.vx))
  const height = Math.max(0, fighter.height + fighter.rise)
  const inAir = height > 0
  const isAtWall = x !== fighter.x + fighter.vx
  const moved = {
    ...fighter,
    x,
    height,
    vx: fighter.vx * (isAtWall ? BOUNCE : inAir ? 1 : SLIDE),
    rise: inAir ? fighter.rise - GRAVITY : 0,
    since: fighter.since + 1,
    grace: Math.max(0, fighter.grace - 1),
  }
  const isLanding = fighter.height > 0 && !inAir
  if (isLanding && fighter.act === "flung") return beginAct(moved, "down")
  if (isLanding && fighter.act === "lunge") return recovering(moved)
  if (isLanding && fighter.act === "kick") {
    const isMissed = fighter.hit.length === 0
    return beginAct({ ...moved, vx: 0 }, isMissed ? "landing" : "free")
  }
  return moved.since >= stepsOf(moved) ? freed(moved) : moved
}
