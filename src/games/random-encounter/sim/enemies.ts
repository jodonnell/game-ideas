import { randomBelow } from "@/src/sim/random"
import { ATTACKS, type AttackName } from "./attacks"
import {
  beginAct,
  staysUp,
  type Fighter,
  type Kind,
  type Side,
} from "./fighter"
import type { Shot } from "./shots"
import { isTheirTurn } from "./turns"

export type Enemy = Exclude<Kind, "player">

/** How each kind of enemy goes about it. */
type Habit = Readonly<{
  attack: AttackName
  walk: number
  /** They come closer than `far`, and go back from closer than `near`. */
  near: number
  far: number
  /** From how far away they attack. */
  range: number
  /** How long they wait between two attacks: this, and up to as much again. */
  rest: number
}>

export const HABITS: Readonly<Record<Enemy, Habit>> = {
  slime: {
    attack: "lunge",
    walk: 3,
    near: 120,
    far: 200,
    range: 215,
    rest: 18,
  },
  knight: {
    attack: "swing",
    walk: 2.4,
    near: 60,
    far: 115,
    range: 120,
    rest: 24,
  },
  // Anywhere
  mage: { attack: "cast", walk: 2, near: 420, far: 560, range: 1280, rest: 40 },
}

const habitOf = ({ kind }: Fighter): Habit => HABITS[kind as Enemy]

/** Goes to where they like to be from the player. */
const approach = (enemy: Fighter, player: Fighter): Fighter => {
  const { near, far, walk } = habitOf(enemy)
  const facing: Side = player.x < enemy.x ? -1 : 1
  const distance = Math.abs(player.x - enemy.x)
  const vx = distance > far ? walk : distance < near ? -walk / 2 : 0
  return { ...enemy, facing, vx: facing * vx }
}

/** Nobody begins an attack on a player who can't do anything about it. */
const BUSY: ReadonlySet<Fighter["act"]> = new Set(["flung", "down", "hold"])
/** Nor on one in the air, unless they are down again so long before the blow. */
const DOWN_BEFORE = 14

/** What the enemies do in this step. At most one of them begins an attack. */
export const decide = (
  enemies: readonly Fighter[],
  shots: readonly Shot[],
  player: Fighter,
  random: number,
): Readonly<{ enemies: readonly Fighter[]; random: number }> => {
  const moving = enemies.map((enemy) =>
    enemy.act === "free"
      ? { ...approach(enemy, player), rest: enemy.rest - 1 }
      : enemy,
  )
  if (BUSY.has(player.act)) return { enemies: moving, random }

  const next = moving.find((enemy) => {
    const { attack, range } = habitOf(enemy)
    return (
      enemy.act === "free" &&
      enemy.rest < 0 &&
      !staysUp(player, ATTACKS[attack].windUp - DOWN_BEFORE) &&
      Math.abs(player.x - enemy.x) <= range &&
      isTheirTurn(beginAct(enemy, attack), moving, shots, player)
    )
  })
  if (!next) return { enemies: moving, random }

  const { attack, rest } = habitOf(next)
  const extra = randomBelow(random, rest)
  const attacker = {
    ...beginAct({ ...next, vx: 0 }, attack),
    rest: rest + extra.value,
    since: -next.slow,
  }
  return {
    enemies: moving.map((each) => (each === next ? attacker : each)),
    random: extra.random,
  }
}
