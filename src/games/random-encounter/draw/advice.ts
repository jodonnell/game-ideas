import { ATTACKS } from "../sim/attacks"
import { attackOf, isSteady, type Fighter } from "../sim/fighter"
import type { State } from "../sim/rules"

/** From how near a throw gets hold of somebody, with the step that is in it */
const NEAR = 115
/** How long it is to be read why they were hit. */
const READ = 70
/** Whoever is hit so soon after a blow of their own had better have blocked. */
const SOON = 50
/** Whoever has done it so often knows how, and has only been too late. */
const KNOWN = 3

const isComing = ({ act, since, x, facing }: Fighter, player: Fighter) =>
  (act === "lunge" || act === "swing") &&
  since < ATTACKS[act].windUp + ATTACKS[act].active &&
  (player.x - x) * facing > 0

/** In how many steps they hit */
const comesIn = (enemy: Fighter): number =>
  (attackOf(enemy)?.windUp ?? 0) - enemy.since

/**
 * What to do just now, for as long as it is so, until it was done. Whoever is hit then
 * is told again, until they know how. Nobody has to read anything before a fight.
 */
export const createAdvice = () => {
  let blocked = 0
  let isAdvised = true
  let hasThrown = false
  let hasStoppedShot = false
  /** For how many steps more a blow that stopped nobody matters */
  let shrugged = 0
  let reading = 0

  return ({ player, enemies, landed, shots }: State): string | null => {
    shrugged = Math.max(0, shrugged - 1)
    reading = Math.max(0, reading - 1)
    for (const { by, how, on, isBlocked } of landed) {
      const struck = enemies.find(({ id }) => id === on)
      if (by === 0 && struck && isSteady(struck)) shrugged = SOON
      if (on !== 0) continue
      if (isBlocked) blocked += 1
      hasStoppedShot ||= isBlocked && how === "cast"
      isAdvised = !isBlocked && blocked < KNOWN
      if (isAdvised && shrugged > 0) reading = READ
    }
    // Nor does anybody get hold of them.
    const isInReach = ({ x }: Fighter) => Math.abs(x - player.x) < NEAR
    if (
      player.act === "throw" &&
      enemies.some((each) => isSteady(each) && isInReach(each))
    ) {
      shrugged = SOON
    }
    hasThrown ||= enemies.some(
      ({ act, hasShield }) => act === "held" && hasShield,
    )
    if (reading > 0) return "Nothing stops blue: block!"
    const [attacker] = enemies
      .filter((each) => isComing(each, player))
      .toSorted((one, other) => comesIn(one) - comesIn(other))
    if (attacker && isAdvised) {
      const blue = `Blue: hold ${attacker.facing < 0 ? "A" : "D"} to block!`
      return attacker.hasShield ? blue : `Yellow: hit! ${blue}`
    }
    const shot = shots.find(({ x, way }) => (player.x - x) * way > 0)
    if (shot && !hasStoppedShot) {
      return `Hold ${shot.way < 0 ? "A" : "D"} until it hits!`
    }
    // A throw takes the nearest one.
    const ahead = enemies
      .filter(({ health }) => health > 0)
      .map((each) => ({ each, far: (each.x - player.x) * player.facing }))
      .filter(({ far }) => far > 0 && far < NEAR)
      .toSorted((one, other) => one.far - other.far)
    const isShielded = ahead.length > 0 && ahead[0].each.hasShield
    const isTime = !attacker && !hasThrown && player.act !== "hold"
    return isShielded && isTime ? "E: throw the knight!" : null
  }
}
