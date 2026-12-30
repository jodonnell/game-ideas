import { ATTACKS } from "../sim/attacks"
import { isSteady, type Fighter } from "../sim/fighter"
import type { State } from "../sim/rules"

/** From how near a throw gets hold of somebody, with the step that is in it */
const NEAR = 115
/** How long it is to be read why they were hit. */
const READ = 70
/** Whoever is hit so soon after a blow of their own had better have blocked. */
const SOON = 50

const isComing = ({ act, since, x, facing }: Fighter, player: Fighter) =>
  (act === "lunge" || act === "swing") &&
  since < ATTACKS[act].windUp + ATTACKS[act].active &&
  (player.x - x) * facing > 0

/**
 * What to do just now, for as long as it is so, until it was done. Whoever is hit
 * is told again. Nobody has to read anything before a fight.
 */
export const createAdvice = () => {
  let hasBlocked = false
  let hasThrown = false
  /** For how many steps more a blow that stopped nobody matters */
  let shrugged = 0
  let reading = 0

  return ({ player, enemies, landed }: State): string | null => {
    shrugged = Math.max(0, shrugged - 1)
    reading = Math.max(0, reading - 1)
    for (const { by, on, isBlocked } of landed) {
      const struck = enemies.find(({ id }) => id === on)
      if (by === 0 && struck && isSteady(struck)) shrugged = SOON
      if (on !== 0) continue
      hasBlocked = isBlocked
      if (!isBlocked && shrugged > 0) reading = READ
    }
    hasThrown ||= enemies.some(
      ({ act, hasShield }) => act === "held" && hasShield,
    )
    if (reading > 0) return "No punch stops blue: block!"
    const attacker = enemies.find((each) => isComing(each, player))
    if (attacker && !hasBlocked) {
      // The mark says when, by its colour.
      return `Blue: keep holding ${attacker.facing < 0 ? "A" : "D"} to block!`
    }
    // A throw takes the nearest one.
    const ahead = enemies
      .filter(({ health }) => health > 0)
      .map((each) => ({ each, far: (each.x - player.x) * player.facing }))
      .filter(({ far }) => far > 0 && far < NEAR)
      .toSorted((one, other) => one.far - other.far)
    const isShielded = ahead.length > 0 && ahead[0].each.hasShield
    return isShielded && !attacker && !hasThrown ? "E: throw the knight!" : null
  }
}
