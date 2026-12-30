import type { Container } from "pixi.js"
import { ATTACKS } from "../sim/attacks"
import { BODIES, type Fighter } from "../sim/fighter"
import type { State } from "../sim/rules"
import { createText, createWords, inPicture } from "./words"

/** From how near it is worth saying how to get past a shield */
const NEAR = 170

const isComing = ({ act, since, x, facing }: Fighter, player: Fighter) =>
  (act === "lunge" || act === "swing") &&
  since < ATTACKS[act].windUp + ATTACKS[act].active &&
  (player.x - x) * facing > 0

/**
 * What to do just now, for as long as it is so, until it was done once. Nobody has
 * to read anything before a fight.
 */
export const createAdvice = (parent: Container) => {
  const text = createText(25, "#9fe8ff")
  createWords(parent).addChild(text)
  let hasBlocked = false
  let hasThrown = false

  const adviceFor = ({ player, enemies, decided }: State) => {
    if (decided > 0) return null
    const attacker = enemies.find((each) => isComing(each, player))
    if (attacker && !hasBlocked) {
      // Not over the mark of whoever attacks
      const aside = attacker.facing * 56
      const key = attacker.facing < 0 ? "A" : "D"
      return { words: `Hold ${key} to block`, over: player, aside }
    }
    const knight = enemies.find(
      ({ hasShield, x }) =>
        hasShield &&
        Math.abs(x - player.x) < NEAR &&
        (x - player.x) * player.facing > 0,
    )
    if (!knight || attacker || hasThrown) return null
    return { words: "E: throw him!", over: knight, aside: 0 }
  }

  return {
    step({ landed, enemies }: State) {
      hasBlocked ||= landed.some(({ on, isBlocked }) => on === 0 && isBlocked)
      hasThrown ||= enemies.some(
        ({ act, hasShield }) => act === "held" && hasShield,
      )
    },
    /** `fighters` are where they are drawn. */
    draw(now: State, fighters: readonly Fighter[]) {
      const advice = adviceFor(now)
      text.visible = advice !== null
      if (!advice) return
      const { words, over, aside } = advice
      const at = fighters.find(({ id }) => id === over.id) ?? over
      if (text.text !== words) text.text = words
      text.position.set(
        inPicture(at.x + aside),
        -at.height - BODIES[at.kind].tall - 62,
      )
    },
  }
}
