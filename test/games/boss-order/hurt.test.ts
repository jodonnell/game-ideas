import { describe, expect, it } from "vitest"
import { FLOOR } from "@/src/games/boss-order/sim/arena"
import { BOSS } from "@/src/games/boss-order/sim/boss"
import {
  EARLY_STEPS,
  FIRE_STEPS,
  KNOCKED_STEPS,
  PLAYER,
  SAFE_STEPS,
} from "@/src/games/boss-order/sim/player"
import {
  begin,
  outcome,
  STOP_STEPS,
  step,
  type State,
} from "@/src/games/boss-order/sim/rules"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"

const after = (state: State, input: GameInput, steps: number) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = step(now, input)
  return now
}

/** Standing right against the boss, on its left. */
const touching = (): State => {
  const start = begin(1)
  const x = start.boss.x - BOSS.reach
  return { ...start, player: { ...start.player, x } }
}

const jump: GameInput = {
  ...NO_INPUT,
  primary: { isDown: true, isPressed: true, isReleased: false },
}
const tapShot: GameInput = {
  ...NO_INPUT,
  use: { isDown: false, isPressed: true, isReleased: true },
}

describe("being hurt", () => {
  it("costs health when the boss is touched, and throws the player off", () => {
    const start = touching()
    const hurt = step(start, NO_INPUT)
    expect(hurt.player.health).toBe(PLAYER.health - 1)
    const later = after(hurt, NO_INPUT, STOP_STEPS.hurt + KNOCKED_STEPS)
    expect(later.player.x).toBeLessThan(start.player.x)
  })

  it("doesn't happen beside the boss", () => {
    const start = touching()
    const x = start.boss.x - BOSS.reach - PLAYER.width / 2
    const beside = { ...start, player: { ...start.player, x } }
    expect(step(beside, NO_INPUT).player.health).toBe(PLAYER.health)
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
      player: { ...state.player, x: touching().player.x, y: FLOOR },
    })
    const steps = STOP_STEPS.hurt + SAFE_STEPS
    const safe = back(after(hurt, NO_INPUT, steps - 2))
    expect(step(safe, NO_INPUT).player.health).toBe(PLAYER.health - 1)
    const unsafe = back(after(hurt, NO_INPUT, steps))
    expect(step(unsafe, NO_INPUT).player.health).toBe(PLAYER.health - 2)
  })

  it("ends the fight when no health is left, and says so with the time", () => {
    const start = touching()
    const weak = { ...start, player: { ...start.player, health: 1 } }
    expect(outcome(weak)).toBeNull()
    const beaten = step(weak, NO_INPUT)
    const words = outcome(beaten)
    expect(words).toContain((beaten.steps / STEPS_PER_SECOND).toFixed(1))
    expect(outcome(after(beaten, NO_INPUT, SAFE_STEPS))).toBe(words)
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
