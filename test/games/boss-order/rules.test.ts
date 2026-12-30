import { describe, expect, it } from "vitest"
import {
  begin,
  outcome,
  step,
  type State,
} from "@/src/games/boss-order/sim/rules"
import { FLOOR, PLATFORMS } from "@/src/games/boss-order/sim/arena"
import {
  EARLY_STEPS,
  FIRE_STEPS,
  LEDGE_STEPS,
  PLAYER,
} from "@/src/games/boss-order/sim/player"
import { BOSS } from "@/src/games/boss-order/sim/boss"
import { FIELD } from "@/src/sim/field"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"

const LONG = 10 * STEPS_PER_SECOND

const right: GameInput = { ...NO_INPUT, move: { x: 1, y: 0 } }
const left: GameInput = { ...NO_INPUT, move: { x: -1, y: 0 } }

const after = (state: State, input: GameInput, steps: number) => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = step(now, input)
  return now
}

const at = (state: State, x: number, y: number): State => ({
  ...state,
  player: { ...state.player, x, y },
})

describe("running", () => {
  it("goes at full speed at once, and stops at once", () => {
    const start = begin(1)
    const one = step(start, right)
    const two = step(one, right)
    expect(one.player.x).toBeGreaterThan(start.player.x)
    expect(two.player.x - one.player.x).toBeCloseTo(
      one.player.x - start.player.x,
    )
    expect(step(two, NO_INPUT).player.x).toBe(two.player.x)
  })

  it("is as fast with up or down held too, or a stick pushed partly", () => {
    const start = begin(1)
    const partly = { ...NO_INPUT, move: { x: 0.6, y: 0.6 } }
    expect(step(start, partly).player.x).toBe(step(start, right).player.x)
  })

  it("faces the way it last went", () => {
    const start = begin(1)
    expect(step(start, left).player.facing).toBe(-1)
    expect(after(step(start, left), NO_INPUT, 5).player.facing).toBe(-1)
    expect(step(start, right).player.facing).toBe(1)
  })

  it("stops at the walls", () => {
    const start = begin(1)
    expect(after(start, left, LONG).player.x).toBe(PLAYER.width / 2)
    expect(after(start, right, LONG).player.x).toBe(
      FIELD.width - PLAYER.width / 2,
    )
  })
})

describe("falling", () => {
  it("ends on the floor", () => {
    const start = at(begin(1), PLAYER.width / 2, FLOOR - 200)
    const { player } = after(start, NO_INPUT, LONG)
    expect(player.y).toBe(FLOOR)
    expect(player.isStanding).toBe(true)
  })

  it.each(PLATFORMS)("ends on the platform at $x, $y", ({ x, y, width }) => {
    const above = at(begin(1), x + width / 2, y - 50)
    expect(after(above, NO_INPUT, LONG).player.y).toBe(y)
  })

  it("begins past the edge of a platform", () => {
    const [{ x, y }] = PLATFORMS
    const { player } = after(at(begin(1), x + 10, y), left, LONG)
    expect(player.y).toBe(FLOOR)
  })
})

const jump: GameInput = {
  ...NO_INPUT,
  primary: { isDown: true, isPressed: true, isReleased: false },
}
const holdJump: GameInput = {
  ...NO_INPUT,
  primary: { isDown: true, isPressed: false, isReleased: false },
}

/** How far up a jump goes with the button held for some steps. */
const jumpHeight = (heldSteps: number) => {
  let now = step(begin(1), jump)
  let top = now.player.y
  for (let i = 1; !now.player.isStanding; i += 1) {
    now = step(now, i < heldSteps ? holdJump : NO_INPUT)
    top = Math.min(top, now.player.y)
  }
  return FLOOR - top
}

describe("jumping", () => {
  it("goes higher the longer the button is held", () => {
    expect(jumpHeight(1)).toBeGreaterThan(0)
    expect(jumpHeight(8)).toBeGreaterThan(jumpHeight(1))
    expect(jumpHeight(LONG)).toBeGreaterThan(jumpHeight(8))
  })

  it("goes up for a tap that is shorter than a step", () => {
    const tap = {
      ...NO_INPUT,
      primary: { isDown: false, isPressed: true, isReleased: true },
    }
    expect(step(begin(1), tap).player.y).toBeLessThan(FLOOR)
  })

  it("isn't done again by keeping the button down", () => {
    const landed = after(step(begin(1), jump), holdJump, LONG)
    expect(landed.player.isStanding).toBe(true)
  })

  it("can't be done in the air", () => {
    const falling = after(at(begin(1), 640, 0), NO_INPUT, LEDGE_STEPS + 1)
    expect(step(falling, jump).player.fallSpeed).toBeGreaterThan(0)
  })

  it("reaches each platform from the floor or from the one below", () => {
    const heights = [FLOOR, ...PLATFORMS.map(({ y }) => y)].sort(
      (a, b) => b - a,
    )
    heights.slice(1).forEach((height, i) => {
      expect(heights[i] - height).toBeLessThan(jumpHeight(LONG))
    })
  })

  it("goes up through a platform, and lands on it", () => {
    const [{ x, y, width }] = PLATFORMS
    const below = at(begin(1), x + width / 2, FLOOR)
    expect(after(step(below, jump), holdJump, LONG).player.y).toBe(y)
  })

  it("still counts if it is pressed just before landing", () => {
    const falling = at(begin(1), 640, FLOOR - 250)
    const untilLanding = (state: State) => {
      let steps = 0
      for (let now = state; !now.player.isStanding || steps === 0; steps += 1) {
        now = step(now, NO_INPUT)
      }
      return steps
    }
    const early = untilLanding(falling)
    const jumpsAgain = (stepsBefore: number) => {
      const pressed = step(after(falling, NO_INPUT, early - stepsBefore), jump)
      return after(pressed, holdJump, stepsBefore).player.fallSpeed < 0
    }
    expect(jumpsAgain(EARLY_STEPS - 1)).toBe(true)
    expect(jumpsAgain(EARLY_STEPS + 1)).toBe(false)
  })

  it("still counts just after leaving a ledge, but not later", () => {
    const [{ x, y }] = PLATFORMS
    let now = step(at(begin(1), x, y), NO_INPUT)
    while (now.player.isStanding) now = step(now, left)
    expect(step(now, jump).player.fallSpeed).toBeLessThan(0)
    const late = after(now, NO_INPUT, LEDGE_STEPS)
    expect(step(late, jump).player.fallSpeed).toBeGreaterThan(0)
  })
})

const shoot: GameInput = {
  ...NO_INPUT,
  use: { isDown: true, isPressed: false, isReleased: false },
}

describe("shooting", () => {
  it("fires again and again while the button is held", () => {
    const start = begin(1)
    expect(step(start, NO_INPUT).bullets).toHaveLength(0)
    expect(step(start, shoot).bullets).toHaveLength(1)
    expect(after(start, shoot, 2).bullets).toHaveLength(1)
    expect(after(start, shoot, FIRE_STEPS + 1).bullets).toHaveLength(2)
  })

  it("works with either of two buttons, and with a short tap", () => {
    const { use } = shoot
    const tap = { isDown: false, isPressed: true, isReleased: true }
    expect(
      step(begin(1), { ...NO_INPUT, secondary: use }).bullets,
    ).toHaveLength(1)
    expect(step(begin(1), { ...NO_INPUT, use: tap }).bullets).toHaveLength(1)
  })

  it("sends a bullet straight ahead, until it is out of the arena", () => {
    const fired = step(step(begin(1), left), shoot)
    const next = step(fired, NO_INPUT)
    expect(next.bullets[0].x).toBeLessThan(fired.bullets[0].x)
    expect(next.bullets[0].y).toBe(fired.bullets[0].y)
    expect(after(fired, NO_INPUT, LONG).bullets).toHaveLength(0)
  })

  it("hurts the boss, and uses the bullet up", () => {
    const start = begin(1)
    let now = step(start, shoot)
    while (now.bullets.length > 0) now = step(now, NO_INPUT)
    expect(now.boss.health).toBe(BOSS.health - 1)
  })
})

describe("the end", () => {
  it("comes when the boss is beaten, and says so with the time", () => {
    const start = begin(1)
    const nearly = { ...start, boss: { ...start.boss, health: 1 } }
    let now = step(nearly, shoot)
    while (now.boss.health > 0) {
      expect(outcome(now)).toBeNull()
      now = step(now, NO_INPUT)
    }
    const words = outcome(now)
    expect(words).toContain((now.steps / STEPS_PER_SECOND).toFixed(1))
    expect(outcome(after(now, NO_INPUT, LONG))).toBe(words)
  })
})
