import { describe, expect, it } from "vitest"
import { FLOOR } from "@/src/games/boss-order/sim/arena"
import { BOSS } from "@/src/games/boss-order/sim/boss"
import {
  EARLY_STEPS,
  FIRE_STEPS,
  hasJumped,
  HURT,
  KNOCKED_STEPS,
  PLAYER,
  SAFE_STEPS,
} from "@/src/games/boss-order/sim/player"
import {
  begin,
  STOP_STEPS,
  step,
  type State,
} from "@/src/games/boss-order/sim/rules"
import { NO_INPUT } from "@/src/sim/input"
import { after, begun, jump, tapShot } from "./helpers"

/** Standing against the boss, on its left. */
const touching = (): State => {
  const start = begun()
  const x = start.boss.x - BOSS.reach / 2
  return { ...start, player: { ...start.player, x } }
}

describe("being hurt", () => {
  it("costs health when the boss is touched, and throws the player off", () => {
    const start = touching()
    const hurt = step(start, NO_INPUT)
    expect(hurt.player.health).toBe(PLAYER.health - 1)
    const later = after(hurt, NO_INPUT, STOP_STEPS.hurt + KNOCKED_STEPS)
    expect(later.player.x).toBeLessThan(start.player.x)
  })

  it("doesn't happen at the very rim of the boss", () => {
    const { boss, player } = touching()
    const far = 0.95 * BOSS.reach + HURT.reach
    const atRim = { ...player, x: boss.x - far, y: boss.y + 10 }
    const now = step({ ...touching(), player: atRim }, NO_INPUT)
    expect(now.player.health).toBe(PLAYER.health)
  })

  it.each([-1, 1])("happens as soon as they touch, on side %i", (side) => {
    const { boss, player } = touching()
    const x = boss.x + side * (BOSS.hurts + HURT.reach - 1)
    for (const y of [boss.y + HURT.top - 1, boss.y + HURT.bottom + 1]) {
      const beside = { ...player, x, y }
      const now = step({ ...touching(), player: beside }, NO_INPUT)
      expect(now.player.health).toBe(PLAYER.health - 1)
    }
  })

  it("throws them up, but isn't a jump", () => {
    const start = touching()
    const hurt = step(start, NO_INPUT)
    expect(hurt.player.fallSpeed).toBeLessThan(0)
    expect(hasJumped(start.player, hurt.player)).toBe(false)
  })

  it("stops everything for a moment", () => {
    const hurt = step(touching(), NO_INPUT)
    const stopped = after(hurt, NO_INPUT, STOP_STEPS.hurt)
    expect(stopped.player.y).toBe(hurt.player.y)
    expect(step(stopped, NO_INPUT).player.y).toBeLessThan(hurt.player.y)
  })

  it("can't happen again for a while, but then it can", () => {
    const hurt = step(touching(), NO_INPUT)
    const back = (state: State): State => ({
      ...state,
      boss: touching().boss,
      player: { ...state.player, x: touching().player.x, y: FLOOR },
    })
    const steps = STOP_STEPS.hurt + SAFE_STEPS
    const safe = back(after(hurt, NO_INPUT, steps - 2))
    expect(step(safe, NO_INPUT).player.health).toBe(PLAYER.health - 1)
    const unsafe = back(after(hurt, NO_INPUT, steps))
    expect(step(unsafe, NO_INPUT).player.health).toBe(PLAYER.health - 2)
  })
})

describe("what is pressed", () => {
  it("counts after a stop too, for a jump", () => {
    const start = { ...begin(1), stopped: EARLY_STEPS * 2 }
    const pressed = step(start, jump)
    const going = after(pressed, NO_INPUT, start.stopped)
    expect(going.player.y).toBeLessThan(FLOOR)
  })

  it("counts after a stop too, for a shot", () => {
    const start = { ...begin(1), stopped: EARLY_STEPS * 2 }
    const going = after(step(start, tapShot), NO_INPUT, start.stopped)
    expect(going.bullets).toHaveLength(1)
  })

  it("counts while the gun can't shoot yet", () => {
    const twice = step(step(begin(1), tapShot), tapShot)
    expect(twice.bullets).toHaveLength(1)
    expect(after(twice, NO_INPUT, FIRE_STEPS).bullets).toHaveLength(2)
  })
})
