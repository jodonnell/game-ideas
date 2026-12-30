import { describe, expect, it } from "vitest"
import { BOSS } from "@/src/games/boss-order/sim/boss"
import {
  END_STEPS,
  isOver,
  outcome,
  step,
  STOP_STEPS,
  type State,
} from "@/src/games/boss-order/sim/rules"
import { NO_INPUT } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { after, begun, nearlyWon, shoot, untilOver } from "./helpers"

const nearlyLost = (): State => {
  const start = begun()
  const x = start.boss.x - BOSS.reach
  return { ...start, player: { ...start.player, x, health: 1 } }
}

describe("the end", () => {
  it.each([
    ["broke", nearlyWon()],
    ["won", nearlyLost()],
  ])("says who %s, with the time it took", (word, start) => {
    expect(outcome(start)).toBeNull()
    const over = untilOver(start, shoot)
    const words = outcome(after(over, NO_INPUT, STOP_STEPS.end + END_STEPS.won))
    expect(words).toContain(word)
    expect(words).toContain((over.steps / STEPS_PER_SECOND).toFixed(1))
    expect(outcome(after(over, NO_INPUT, 3 * END_STEPS.won))).toBe(words)
  })

  it("is seen before it is told", () => {
    const over = untilOver(nearlyWon(), shoot)
    expect(over.stopped).toBe(STOP_STEPS.end)
    expect(outcome(after(over, NO_INPUT, STOP_STEPS.end))).toBeNull()
  })

  it("can't be undone by what is still in the air", () => {
    let now = untilOver(nearlyWon(), shoot)
    const { x, y } = now.player
    now = { ...now, stones: [{ x, y: y - 100, speed: 0, wait: 0 }] }
    now = after(now, NO_INPUT, 3 * END_STEPS.won)
    expect(now.player.health).toBeGreaterThan(0)
    expect(isOver(step(now, NO_INPUT))).toBe(true)
  })
})
