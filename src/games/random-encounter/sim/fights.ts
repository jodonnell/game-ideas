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
}>

/** Each fight brings one kind more, on both sides as soon as there are two. */
const FIGHTS: readonly (readonly Place[])[] = [
  [{ kind: "slime", at: 330, rest: 20 }],
  [
    { kind: "slime", at: -330, rest: 20 },
    { kind: "knight", at: 330, rest: 50 },
  ],
  [
    { kind: "slime", at: -330, rest: 60 },
    { kind: "knight", at: 280, rest: 100 },
    { kind: "mage", at: 520, rest: 10 },
  ],
]
export const LAST_FIGHT = FIGHTS.length - 1

/** Who comes to a fight. Chance decides which side is which. */
export const enemiesFor = (
  fight: number,
  random: number,
): Readonly<{ enemies: readonly Fighter[]; random: number }> => {
  const side = randomBelow(random, 2)
  const enemies = FIGHTS[fight].map(({ kind, at, rest }, i) => {
    const from = side.value === 0 ? at : -at
    const enemy = newFighter(
      kind,
      i + 1,
      FIELD.width / 2 + from,
      from < 0 ? 1 : -1,
    )
    return { ...enemy, rest }
  })
  return { enemies, random: side.random }
}
