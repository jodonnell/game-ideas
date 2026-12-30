import { randomBelow } from "@/src/sim/random"
import type { AttackName } from "./attacks"
import { beginAct, type Fighter, type Kind, type Side } from "./fighter"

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
    rest: 45,
  },
  knight: {
    attack: "swing",
    walk: 2.4,
    near: 60,
    far: 115,
    range: 120,
    rest: 45,
  },
  // Anywhere
  mage: { attack: "cast", walk: 2, near: 420, far: 560, range: 1280, rest: 60 },
}

/** Goes to where they like to be from the player. */
const approach = (
  enemy: Fighter,
  player: Fighter,
  { near, far, walk }: Habit,
): Fighter => {
  const facing: Side = player.x < enemy.x ? -1 : 1
  const distance = Math.abs(player.x - enemy.x)
  const vx = distance > far ? walk : distance < near ? -walk / 2 : 0
  return { ...enemy, facing, vx: facing * vx }
}

/** What the enemies do in this step. */
export const decide = (
  enemies: readonly Fighter[],
  player: Fighter,
  random: number,
): Readonly<{ enemies: readonly Fighter[]; random: number }> => {
  let drawn = random
  const decided = enemies.map((enemy) => {
    if (enemy.act !== "free" || enemy.kind === "player") return enemy
    const habit = HABITS[enemy.kind]
    const near = approach(enemy, player, habit)
    if (enemy.rest > 0) return { ...near, rest: enemy.rest - 1 }
    if (Math.abs(player.x - enemy.x) > habit.range) return near
    const extra = randomBelow(drawn, habit.rest)
    drawn = extra.random
    return {
      ...beginAct({ ...near, vx: 0 }, habit.attack),
      rest: habit.rest + extra.value,
    }
  })
  return { enemies: decided, random: drawn }
}
