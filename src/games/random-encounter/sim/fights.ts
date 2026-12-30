import { FIELD } from "@/src/sim/field"
import { randomBelow } from "@/src/sim/random"
import type { Enemy } from "./enemies"
import { newFighter, type Fighter } from "./fighter"

type Place = Readonly<{
  kind: Enemy
  /** How far from the middle, and on which side. */
  at: number
  /** How long they wait before their first attack, so that none begin at once. */
  rest: number
  /** How much longer it winds up, so that there is time to understand it. */
  slow?: number
}>

/** Each fight brings one kind more, on both sides as soon as there are two. */
const FIGHTS: readonly (readonly Place[])[] = [
  [{ kind: "slime", at: 280, rest: 20, slow: 24 }],
  [
    { kind: "slime", at: -280, rest: 20 },
    { kind: "knight", at: 280, rest: 50 },
  ],
  [
    { kind: "slime", at: -280, rest: 60 },
    { kind: "knight", at: 230, rest: 100 },
    { kind: "mage", at: 360, rest: 10 },
  ],
]
export const LAST_FIGHT = FIGHTS.length - 1

/** In which step of a fight they are there: one after the other. */
export const arrivesAt = (id: number): number => 23 + id * 5

/** How much nearer than their place somebody may begin */
const NEARER = 70
/** How much longer than they would somebody may wait */
const LONGER = 40

/** Who comes to a fight. Chance decides which side is which, and a little more. */
export const enemiesFor = (
  fight: number,
  random: number,
): Readonly<{ enemies: readonly Fighter[]; random: number }> => {
  const side = randomBelow(random, 2)
  let drawn = side.random
  const enemies = FIGHTS[fight].map(({ kind, at, rest, slow = 0 }, i) => {
    const nearer = randomBelow(drawn, NEARER)
    const longer = randomBelow(nearer.random, LONGER)
    drawn = longer.random
    const way = Math.sign(at) * (side.value === 0 ? 1 : -1)
    const x = FIELD.width / 2 + way * (Math.abs(at) - nearer.value)
    const enemy = newFighter(kind, i + 1, x, way < 0 ? 1 : -1)
    return {
      ...enemy,
      slow,
      grace: arrivesAt(enemy.id),
      rest: rest + longer.value,
    }
  })
  return { enemies, random: drawn }
}
