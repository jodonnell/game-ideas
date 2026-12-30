import { LAST_FIGHT } from "../sim/fights"
import type { Landing } from "../sim/hits"
import { AFTERWARDS, type State } from "../sim/rules"
import { createAdvice } from "./advice"
import { INTO } from "./camera"

const APPEARS = [
  "A slime appears!",
  "A slime and a knight appear!",
  "Slime, knight and mage appear!",
]
const SPOILS = [
  "You found a sandwich.",
  "You found his lunch, too.",
  "You found 3 gold.",
]
/** How long it is to be read who appears, and who has hit whom */
const READ = 74
/** What they say who have hit a friend, the first time and later */
const SORRY = ["Sorry!", "Sorry again!", "It gets awkward."]
/** The last blow is to be seen first. */
const WAIT = 6
/** And who has won before what they got for it. */
const LATER = 70

/** In the middle of the winner's pose, the next ones are there. */
export const STARTLED = AFTERWARDS - INTO - 16

/** What such a game says of all this, or null while it has nothing to say. */
export const createSaying = () => {
  const adviceFor = createAdvice()
  let last: Landing | undefined
  let sorry = { words: "", until: 0, said: 0 }
  let mishaps = 0

  return (state: State, since: number): string | null => {
    const { player, enemies, fight, decided, landed, time } = state
    const advice = adviceFor(state)
    const kindOf = (who: number) => enemies.find(({ id }) => id === who)?.kind
    const oops = landed.find(
      ({ by, on, how, isBlocked }) =>
        by !== 0 && on !== 0 && how !== "body" && !isBlocked,
    )
    if (oops) {
      const words = `The ${kindOf(oops.by)} hits the ${kindOf(oops.on)}.`
      sorry = { words, until: time + READ, said: 0 }
    }
    if (decided > 0) sorry.until = 0
    if (decided === 0) {
      if (advice) {
        // Once it could be read, it would be late to come back to it.
        if (sorry.said > READ / 2) sorry.until = 0
        return advice
      }
      if (time < sorry.until) {
        if (sorry.said === 0) mishaps += 1
        sorry.said += 1
        return `${sorry.words}\n${SORRY[Math.min(mishaps, SORRY.length) - 1]}`
      }
      return since < READ ? APPEARS[fight] : null
    }
    // The picture stands still in this step, but the blow lands only once.
    if (decided === 1 && landed.length > 0) {
      last = landed.find(({ on, isBlocked }) => on === 0 && !isBlocked)
    }
    if (player.health === 0) {
      if (decided <= LATER) return null
      // Nobody who has been beaten since then, by a friend or a last blow
      const standing = enemies.filter(({ health }) => health > 0)
      const winner = standing.find(({ id }) => id === last?.by) ?? standing[0]
      const lesson = last?.how === "cast" ? "a shot" : "blue"
      return `The ${winner?.kind ?? "dungeon"} is now level 2!\nHold away from ${lesson} to block it! R: again`
    }
    // After the last one, the words of the outcome say the rest.
    const until = fight === LAST_FIGHT ? AFTERWARDS / 2 : STARTLED
    return decided < WAIT || decided >= until
      ? null
      : `Victory!\n${SPOILS[fight]}`
  }
}
