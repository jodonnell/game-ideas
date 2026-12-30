import { LAST_FIGHT } from "../sim/fights"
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
  let beatenBy: number | undefined
  let lesson = ""
  let sorry = { words: "", until: 0, isSaid: false }
  let mishaps = 0

  return (state: State, since: number): string | null => {
    const { player, enemies, fight, decided, landed, time } = state
    const advice = adviceFor(state)
    const kindOf = (who: number) => enemies.find(({ id }) => id === who)?.kind
    const oops = landed.find(
      ({ by, on, how }) => by !== 0 && on !== 0 && how !== "body",
    )
    if (oops) {
      const words = `The ${kindOf(oops.by)} hits the ${kindOf(oops.on)}.\n${SORRY[Math.min(mishaps, 2)]}`
      sorry = { words, until: time + READ, isSaid: false }
      mishaps += 1
    }
    if (decided === 0) {
      if (advice) {
        // It would be late to come back to it.
        if (sorry.isSaid) sorry.until = 0
        return advice
      }
      if (time < sorry.until) {
        sorry.isSaid = true
        return sorry.words
      }
      return since < READ ? APPEARS[fight] : null
    }
    // The picture stands still in this step, but the blow lands only once.
    if (decided === 1 && landed.length > 0) {
      const last = landed.find(({ on, isBlocked }) => on === 0 && !isBlocked)
      beatenBy = last?.by
      lesson = last?.how === "cast" ? "a shot" : "blue"
    }
    if (player.health === 0) {
      if (decided <= LATER) return null
      // Nobody who has been beaten since then, by a friend or a last blow
      const standing = enemies.filter(({ health }) => health > 0)
      const winner = standing.find(({ id }) => id === beatenBy) ?? standing[0]
      return `The ${winner?.kind ?? "dungeon"} is now level 2!\nHold away from ${lesson} to block it! R: again`
    }
    // After the last one, the words of the outcome say the rest.
    const until = fight === LAST_FIGHT ? AFTERWARDS / 2 : STARTLED
    return decided < WAIT || decided >= until
      ? null
      : `Victory!\n${SPOILS[fight]}`
  }
}
