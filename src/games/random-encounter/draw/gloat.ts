import type { Fighter } from "../sim/fighter"

/** They catch their breath first. */
const WAITS = 40
const WALKS = 34
const HOP = 36
/** How high the one who is lying there is */
const BODY_HIGH = 26

/** In which step a slime comes down on the one who has lost. */
export const isBouncing = (decided: number): boolean =>
  decided > WAITS + WALKS && (decided - WAITS) % HOP === 0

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
    const share = Math.min(1, time / WALKS)
    const hop = Math.abs(Math.sin((time / HOP) * Math.PI))
    return {
      ...winner,
      x: winner.x + (player.x - winner.x) * share,
      height: hop * 58 + share * BODY_HIGH,
    }
  }
  if (winner.kind === "mage") {
    return { ...winner, height: 16 + Math.sin(time * 0.05) * 14 }
  }
  // The knight wants to be seen from both sides.
  const isTurned = Math.floor(time / 100) % 2 === 1
  return isTurned ? { ...winner, facing: winner.facing === 1 ? -1 : 1 } : winner
}
