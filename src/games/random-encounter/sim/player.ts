import type { GameInput } from "@/src/sim/input"
import { ATTACKS, MOST_LIGHTS, type AttackName } from "./attacks"
import { beginAct, staysUp, type Fighter, type Side } from "./fighter"
import type { Shot } from "./shots"
import { isThreatened } from "./threat"

const WALK = 5
/** Backwards, with an eye on them */
const WALK_BACK = 3.5
const JUMP = 15.5
/** From one jump to the next: most of it is in the air. Else hopping on would win. */
const JUMP_AGAIN = 60
/** A stick is pushed some way only from here on. */
const PUSHED = 0.4
/** For how long a press is remembered that can't be done yet. */
const REMEMBERED = 9
/** A jump is, until they have rested from the last one, if they are about down. */
const JUMP_REMEMBERED = 30

/** What the player asked for last, and hasn't got yet. */
type Wish = Readonly<{
  what: "light" | "heavy" | "throw" | "jump"
  steps: number
}>

export type Hands = Readonly<{
  wish: Wish | null
  /** Up was pushed in the last step too, so it is no new jump. */
  wasUp: boolean
  /** How many light ones have followed each other. */
  lights: number
  /** In how many steps they can jump again. */
  tired: number
}>

export const IDLE_HANDS: Hands = {
  wish: null,
  wasUp: false,
  lights: 0,
  tired: 0,
}

/** W and A at once is a jump, but a stick that isn't held quite level is none. */
const isUp = ({ move }: GameInput) =>
  move.y < -PUSHED && -move.y > Math.abs(move.x) * 0.8

const pushedSide = ({ move }: GameInput): Side | 0 =>
  Math.abs(move.x) < PUSHED ? 0 : move.x < 0 ? -1 : 1

const wishFor = (hands: Hands, input: GameInput): Wish | null => {
  if (input.primary.isPressed) return { what: "light", steps: REMEMBERED }
  if (input.secondary.isPressed) return { what: "heavy", steps: REMEMBERED }
  if (input.use.isPressed) return { what: "throw", steps: REMEMBERED }
  if (isUp(input) && !hands.wasUp) {
    const rest = hands.tired < JUMP_REMEMBERED ? hands.tired + 1 : 0
    return { what: "jump", steps: Math.max(REMEMBERED, rest) }
  }
  return hands.wish
}

/** Takes in what is pressed, also while all is stopped. */
export const readHands = (hands: Hands, input: GameInput): Hands => ({
  ...hands,
  wish: wishFor(hands, input),
  wasUp: isUp(input),
})

const forgetInTime = (hands: Hands): Hands => {
  const { wish } = hands
  const isOver = !wish || wish.steps <= 1
  return {
    ...hands,
    wish: isOver ? null : { ...wish, steps: wish.steps - 1 },
    tired: Math.max(0, hands.tired - 1),
  }
}

/** Which way the player turns. They never turn their back on everybody. */
const turned = (
  { x, facing }: Fighter,
  way: Side | 0,
  enemies: readonly Fighter[],
): Side => {
  const wanted = way || facing
  const isSomeoneThere = enemies.some((each) => (each.x - x) * wanted > 0)
  return isSomeoneThere || enemies.length === 0 ? wanted : (-wanted as Side)
}

const isFree = ({ act }: Fighter) => act === "free" || act === "guard"

/** Light leads on as soon as it has landed. */
const canLeadOn = ({ act, hit, isBlocked }: Fighter) =>
  act === "light" && hit.length > 0 && !isBlocked

/** What the wish comes to from here, or null if it can't be done yet. */
const attackFor = (
  player: Fighter,
  { wish, lights }: Hands,
): AttackName | null => {
  if (!wish || wish.what === "jump") return null
  if (isFree(player) && player.height > 0) {
    // Too near the floor for a kick to hit, it is a blow as they are down.
    return staysUp(player, ATTACKS.kick.windUp) ? "kick" : null
  }
  if (isFree(player)) return wish.what
  if (!canLeadOn(player) || wish.what === "throw") return null
  return wish.what === "light" && lights >= MOST_LIGHTS ? null : wish.what
}

/** What the player does in this step, by what their hands asked for. */
export const control = (
  player: Fighter,
  hands: Hands,
  input: GameInput,
  enemies: readonly Fighter[],
  shots: readonly Shot[],
): Readonly<{ player: Fighter; hands: Hands }> => {
  const waiting = { player, hands: forgetInTime(hands) }
  const way = pushedSide(input)
  const facing = turned(player, way, enemies)
  // Whoever is held is thrown the way that is pushed, if somebody is there to be hit.
  if (player.act === "hold") {
    const others = enemies.filter(({ act }) => act !== "held")
    const to = turned(player, way, others)
    return { ...waiting, player: { ...player, facing: to } }
  }

  const attack = attackFor(player, hands)
  if (attack) {
    const isNext = attack === "light" && player.act === "light"
    return {
      player: {
        ...beginAct(player, attack),
        facing,
        vx: player.height > 0 ? player.vx : facing * ATTACKS[attack].into,
      },
      hands: { ...hands, wish: null, lights: isNext ? hands.lights + 1 : 1 },
    }
  }
  if (player.height > 0) return waiting
  const isJumping =
    isFree(player) && hands.tired === 0 && hands.wish?.what === "jump"
  // A light one that has landed can be broken off to block.
  const canGuard = !isJumping && (isFree(player) || canLeadOn(player))
  if (canGuard && way !== 0 && isThreatened(player, way, enemies, shots)) {
    const isNew = player.act !== "guard"
    const guard = isNew ? beginAct(player, "guard") : player
    return {
      player: { ...guard, facing: -way as Side, vx: 0 },
      // What they asked for before it would take them out of it again.
      hands: isNew ? { ...waiting.hands, wish: null } : waiting.hands,
    }
  }
  if (!isFree(player)) return waiting
  return {
    player: {
      ...player,
      act: "free",
      facing,
      vx: way * (way === facing ? WALK : WALK_BACK),
      rise: isJumping ? JUMP : 0,
    },
    hands: isJumping
      ? { ...hands, wish: null, tired: JUMP_AGAIN }
      : waiting.hands,
  }
}
