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

const THROW_HIM = "E: throw the knight!"

/** In how many steps they hit */
const comesIn = (enemy: Fighter): number =>
  (attackOf(enemy)?.windUp ?? 0) - enemy.since

const isComing = (enemy: Fighter, player: Fighter) =>
  (enemy.act === "lunge" || enemy.act === "swing") &&
  comesIn(enemy) + ATTACKS[enemy.act].active > 0 &&
  !enemy.hit.includes(player.id) &&
  (player.x - enemy.x) * enemy.facing > 0

/**
 * What to do just now, for as long as it is so, until it was done. Whoever is hit then
 * is told again, until they know how. Nobody has to read anything before a fight.
 */
export const createAdvice = () => {
  let blocked = 0
  let isAdvised = true
  let hasThrown = false
  let hasHit = false
  let hasKicked = false
  let hasStoppedShot = false
  /** For how many steps more a blow that stopped nobody matters */
  let shrugged = 0
  let reading = 0

  return ({ fight, player, enemies, landed, shots }: State): string | null => {
    shrugged -= 1
    reading -= 1
    const far = ({ x }: Fighter) => (x - player.x) * player.facing
    // Neither a blow stops them, nor does a throw get hold of them.
    const isGrabbed = (each: Fighter) =>
      player.act === "throw" && isSteady(each) && Math.abs(far(each)) < NEAR
    const isUseless = landed.some(
      ({ by, isShrugged }) => by === 0 && isShrugged,
    )
    if (isUseless || enemies.some(isGrabbed)) shrugged = SOON
    for (const { how, isBlocked } of landed.filter(({ on }) => on === 0)) {
      if (isBlocked) blocked += 1
      hasStoppedShot ||= isBlocked && how === "cast"
      isAdvised = !isBlocked && blocked < KNOWN
      if (isAdvised && shrugged > 0) reading = READ
    }
    hasHit ||= landed.some(({ by }) => by === 0)
    hasKicked ||= player.act === "kick"
    hasThrown ||= enemies.some(
      ({ act, hasShield }) => act === "held" && hasShield,
    )

    if (player.act === "hold") reading = 0
    if (reading > 0) return "Only a block stops blue!"
    // A throw takes the nearest one of those who can be thrown just now.
    const [nearest] = enemies
      .filter(({ health, grace }) => health > 0 && grace === 0)
      .filter(({ act }) => act !== "flung" && act !== "down")
      .filter((each) => !isSteady(each) && far(each) > 0 && far(each) < NEAR)
      .toSorted((one, other) => far(one) - far(other))
    const [attacker] = enemies
      .filter((each) => isComing(each, player))
      .toSorted((one, other) => comesIn(one) - comesIn(other))
    if (attacker && isAdvised) {
      const blue = `Block blue: hold ${attacker.facing < 0 ? "left" : "right"}!`
      if (isSteady(attacker)) return blue
      if (!attacker.hasShield) return `Hit yellow! ${blue}`
      // Only this stops him, and only now.
      return attacker === nearest ? THROW_HIM : blue
    }
    if (attacker) return null
    const shot = shots.find(({ x, way }) => (player.x - x) * way > 0)
    // A shot is there too soon to read it only then.
    const mage = enemies.find(
      (each) =>
        each.act === "cast" &&
        isSteady(each) &&
        (player.x - each.x) * each.facing > 0,
    )
    const way = shot?.way ?? mage?.facing
    if (way && !hasStoppedShot) {
      return `Block the shot: hold ${way < 0 ? "left" : "right"}!`
    }
    if (player.act === "hold") return null
    // There is time to read it while the first one is away.
    const isAway = enemies.every((each) => Math.abs(far(each)) > NEAR)
    if (fight === 0 && hasHit && !hasKicked && isAway) {
      return "In the air, light is a kick!"
    }
    if (hasThrown) return null
    return nearest?.hasShield ? THROW_HIM : null
  }
}
