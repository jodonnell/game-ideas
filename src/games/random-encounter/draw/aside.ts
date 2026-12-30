import { FIELD } from "@/src/sim/field"
import type { Fighter } from "../sim/fighter"

/** So far from the winner, nobody is lying under their feet. */
const APART = 125
/** It is done as they fall, so that nobody sees them slide. */
const FALLS = 30
const EDGE = 60

/** Where a beaten one falls, so that the winner's pose is to be seen alone. */
export const fallingAside = (
  beaten: Fighter,
  winner: Fighter,
  decided: number,
): Fighter => {
  const away = beaten.x - winner.x
  if (decided === 0 || beaten.health > 0 || Math.abs(away) >= APART) {
    return beaten
  }
  const side = Math.sign(away) || winner.facing
  const isRoom =
    Math.abs(winner.x + side * APART - FIELD.width / 2) < FIELD.width / 2 - EDGE
  const goal = winner.x + (isRoom ? side : -side) * APART
  const share = Math.min(1, decided / FALLS)
  return { ...beaten, x: beaten.x + (goal - beaten.x) * share }
}
