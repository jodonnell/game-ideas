import { randomBelow } from "@/src/sim/random"
import { beginAct, type Fighter, type Side } from "./fighter"

/** How an enemy goes about it. */
const SLIME = {
  walk: 3,
  /** They come closer than `far`, and no closer than `near`. */
  near: 120,
  far: 200,
  /** How long they wait between two attacks: this, and up to as much again. */
  rest: 45,
}

/** Goes to where they like to be from the player. */
const approach = (enemy: Fighter, player: Fighter): Fighter => {
  const facing: Side = player.x < enemy.x ? -1 : 1
  const distance = Math.abs(player.x - enemy.x)
  const { near, far, walk } = SLIME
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
    if (enemy.act !== "free") return enemy
    const near = approach(enemy, player)
    if (enemy.rest > 0) return { ...near, rest: enemy.rest - 1 }
    if (Math.abs(player.x - enemy.x) > SLIME.far) return near
    const extra = randomBelow(drawn, SLIME.rest)
    drawn = extra.random
    return {
      ...beginAct({ ...near, vx: 0 }, "lunge"),
      rest: SLIME.rest + extra.value,
    }
  })
  return { enemies: decided, random: drawn }
}
