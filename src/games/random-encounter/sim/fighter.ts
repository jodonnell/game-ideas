import { FIELD } from "@/src/sim/field"
import { ATTACKS, type AttackName } from "./attacks"

export type Side = -1 | 1
type Kind = "player" | "slime"

/** What someone is in the middle of. */
type Act =
  | AttackName
  | "free"
  /** Hurt, but standing. */
  | "stunned"
  /** Knocked off their feet, and in the air. */
  | "flung"
  | "down"
  /** Has somebody over their head. */
  | "hold"
  | "held"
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
  /** For how many steps they have been in the middle of it. */
  since: number
  /** For how long they are stunned. */
  stun: number
  /** Whom their attack has hit already. */
  hit: readonly number[]
}>

export const BODIES: Readonly<
  Record<Kind, Readonly<{ health: number; half: number; tall: number }>>
> = {
  player: { health: 100, half: 24, tall: 100 },
  slime: { health: 60, half: 34, tall: 56 },
}

/** How close to the walls anyone can get. */
export const WALL = 40
const GRAVITY = 0.8
/** How much of their speed is left after a step in which they don't walk. */
const SLIDE = 0.82
const DOWN_STEPS = 26
const LET_GO_STEPS = 14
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
})

export const beginAct = (fighter: Fighter, act: Act): Fighter => ({
  ...fighter,
  act,
  since: 0,
  hit: [],
})

export const attackOf = ({ act }: Fighter) =>
  act in ATTACKS ? ATTACKS[act as AttackName] : null

const stepsOf = (fighter: Fighter): number => {
  const attack = attackOf(fighter)
  if (attack) return attack.windUp + attack.active + attack.recover
  if (fighter.act === "stunned") return fighter.stun
  if (fighter.act === "down") return DOWN_STEPS
  if (fighter.act === "letGo") return LET_GO_STEPS
  return Infinity
}

/** Goes on for a step with what they were doing, and the way they were going. */
export const moveOn = (fighter: Fighter): Fighter => {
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
  }
  const isLanding = fighter.height > 0 && !inAir
  if (isLanding && fighter.act === "flung") return beginAct(moved, "down")
  if (isLanding && fighter.act === "kick") return beginAct(moved, "free")
  return moved.since >= stepsOf(moved) ? beginAct(moved, "free") : moved
}
