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
/** How long it is to be read who appears */
const READ = 74
/** The last blow is to be seen first. */
const WAIT = 6
/** And who has won before what they got for it. */
const LATER = 70

/** In the middle of the winner's pose, the next ones are there. */
export const STARTLED = AFTERWARDS - INTO - 16

/** What such a game says of all this, or null while it has nothing to say. */
export const createSaying = () => {
  const adviceFor = createAdvice()
  let beatenBy = ""

  return (state: State, since: number): string | null => {
    const { player, enemies, fight, decided, landed } = state
    const advice = adviceFor(state)
    if (decided === 0) return advice ?? (since < READ ? APPEARS[fight] : null)
    // The picture stands still in this step, but the blow lands only once.
    if (decided === 1 && landed.length > 0) {
      const last = landed.find(({ on, isBlocked }) => on === 0 && !isBlocked)
      const standing = enemies.filter(({ health }) => health > 0)
      // Whoever shot may be beaten before the shot gets there.
      const by = standing.find(({ id }) => id === last?.by) ?? standing[0]
      beatenBy = by?.kind ?? "dungeon"
    }
    if (player.health === 0) {
      return decided > LATER
        ? `The ${beatenBy} is now level 2!\nTry again? Press R`
        : null
    }
    const isLast = fight === LAST_FIGHT
    if (isLast && decided > LATER * 2)
      return "You found 3 gold.\nAgain? Press R"
    const isOver = decided >= STARTLED && !isLast
    return decided < WAIT || isOver ? null : `Victory!\n${SPOILS[fight]}`
  }
}
