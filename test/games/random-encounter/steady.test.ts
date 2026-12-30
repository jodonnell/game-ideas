import { describe, expect, it } from "vitest"
import { ATTACKS, STEADY } from "@/src/games/random-encounter/sim/attacks"
import { step, type State } from "@/src/games/random-encounter/sim/rules"
import { NO_INPUT } from "@/src/sim/input"
import { after, attacking, facing, HEAVY, LIGHT, THROW, until } from "./hands"

const CLOSE = 70
const hasLanded = ({ landed }: State) => landed.length > 0
/** A slime about to leap in so many steps. */
const leapingIn = (steps: number) =>
  after(attacking(facing(CLOSE)), NO_INPUT, ATTACKS.lunge.windUp - steps)

describe("the end of a wind-up", () => {
  it("isn't stopped by a light blow, though it hurts", () => {
    const start = leapingIn(STEADY)
    const hit = until(step(start, LIGHT), hasLanded)
    expect(hit.enemies[0].health).toBeLessThan(start.enemies[0].health)
    expect(hit.enemies[0].act).toBe("lunge")
  })

  it("is stopped by a heavy one", () => {
    const start = leapingIn(ATTACKS.heavy.windUp + 2)
    expect(until(step(start, HEAVY), hasLanded).enemies[0].act).toBe("flung")
  })

  it("can't be grabbed", () => {
    const start = leapingIn(STEADY)
    const tried = after(start, THROW, ATTACKS.throw.windUp + 2)
    expect(tried.player.act).not.toBe("hold")
  })

  it("the beginning of it is stopped by a light one", () => {
    const start = leapingIn(STEADY + ATTACKS.light.windUp + 4)
    expect(until(step(start, LIGHT), hasLanded).enemies[0].act).toBe("stunned")
  })
})
