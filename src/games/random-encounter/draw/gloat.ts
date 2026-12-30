import type { Fighter } from "../sim/fighter"

/** They catch their breath first. */
const WAITS = 40
const WALKS = 34
const HOP = 36
/** How high the one who is lying there is */
const BODY_HIGH = 26

/** How far a winner has come with it, as soon as it can. */
const arrived = ({ since }: Fighter, time: number): number =>
  Math.min(1, time / WALKS, since / WALKS)

/** Whether a slime comes down on the one who has lost in this step. */
export const isBouncing = (slime: Fighter, decided: number): boolean => {
  const time = decided - WAITS
  const isThere = slime.act === "free" && arrived(slime, time) === 1
  return isThere && slime.health > 0 && time % HOP === 0
}

/** A winner after a fight that the player has lost. The rules care no more. */
export const gloating = (
  winner: Fighter,
  player: Fighter,
  decided: number,
): Fighter => {
  const time = decided - WAITS
  if (time <= 0 || winner.kind === "player" || winner.health === 0)
    return winner
  if (winner.act !== "free") return winner
  if (winner.kind === "slime") {
    // It has found something to jump on.
    const share = arrived(winner, time)
    const hop = Math.abs(Math.sin((time / HOP) * Math.PI))
    return {
      ...winner,
      x: winner.x + (player.x - winner.x) * share,
      height: share * (hop * 58 + BODY_HIGH),
    }
  }
  if (winner.kind === "mage") {
    return {
      ...winner,
      height: arrived(winner, time) * (16 + Math.sin(time * 0.05) * 14),
    }
  }
  // The knight wants to be seen from both sides.
  const isTurned = Math.floor(time / 100) % 2 === 1
  return isTurned ? { ...winner, facing: winner.facing === 1 ? -1 : 1 } : winner
}
