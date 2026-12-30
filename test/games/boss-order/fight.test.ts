import { expect, it } from "vitest"
import { begin, step } from "@/src/games/boss-order/sim/rules"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { goodHands } from "./hands"

const TOO_LONG = 120 * STEPS_PER_SECOND

const fight = (seed: number) => {
  let now = begin(seed)
  while (now.boss.health > 0 && now.player.health > 0) {
    if (now.steps > TOO_LONG) break
    now = step(now, goodHands(now))
  }
  return now
}

it("can be won, by going only by what can be seen", () => {
  for (let seed = 1; seed <= 5; seed += 1) {
    const { boss, steps } = fight(seed)
    expect(boss.health).toBe(0)
    expect(steps).toBeGreaterThan(20 * STEPS_PER_SECOND)
    expect(steps).toBeLessThan(TOO_LONG)
  }
})

it("can be won without being hurt", () => {
  const start = begin(1)
  expect(fight(1).player.health).toBe(start.player.health)
})
