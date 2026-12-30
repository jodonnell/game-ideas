import { describe, expect, it } from "vitest"
import { step, type State } from "@/src/games/boss-order/sim/rules"
import { FLOOR, PLATFORMS } from "@/src/games/boss-order/sim/arena"
import {
  EARLY_STEPS,
  FIRE_STEPS,
  LEDGE_STEPS,
  PLAYER,
} from "@/src/games/boss-order/sim/player"
import { BOSS } from "@/src/games/boss-order/sim/boss"
import { bulletFrom } from "@/src/games/boss-order/sim/bullets"
import { FIELD } from "@/src/sim/field"
import { NO_INPUT } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import {
  after,
  alone,
  begun,
  holdJump,
  jump,
  run,
  shoot,
  tapJump,
} from "./helpers"

const LONG = 10 * STEPS_PER_SECOND

const right = run(1)
const left = run(-1)

const at = (state: State, x: number, y: number): State => ({
  ...state,
  player: { ...state.player, x, y },
})

describe("running", () => {
  it("goes at full speed at once, and stops at once", () => {
    const start = alone()
    const one = step(start, right)
    const two = step(one, right)
    expect(one.player.x).toBeGreaterThan(start.player.x)
    expect(two.player.x - one.player.x).toBeCloseTo(
      one.player.x - start.player.x,
    )
    expect(step(two, NO_INPUT).player.x).toBe(two.player.x)
  })

  it("is as fast with up or down held too, or a stick pushed partly", () => {
    const start = alone()
    const partly = { ...NO_INPUT, move: { x: 0.6, y: 0.6 } }
    expect(step(start, partly).player.x).toBe(step(start, right).player.x)
  })

  it("faces the way it last went", () => {
    const start = alone()
    expect(step(start, left).player.facing).toBe(-1)
    expect(after(step(start, left), NO_INPUT, 5).player.facing).toBe(-1)
    expect(step(start, right).player.facing).toBe(1)
  })

  it("stops at the walls", () => {
    const start = alone()
    expect(after(start, left, LONG).player.x).toBe(PLAYER.width / 2)
    expect(after(start, right, LONG).player.x).toBe(
      FIELD.width - PLAYER.width / 2,
    )
  })
})

describe("falling", () => {
  it.each(PLATFORMS)("ends on the platform at $x, $y", ({ x, y, width }) => {
    const above = at(alone(), x + width / 2, y - 50)
    expect(after(above, NO_INPUT, LONG).player.y).toBe(y)
  })

  it.each(PLATFORMS)(
    "ends there too with only one foot over it, at $x, $y",
    ({ x, y, width }) => {
      const over = PLAYER.width / 4
      for (const edge of [x - over, x + width + over]) {
        const above = at(alone(), edge, y - 50)
        expect(after(above, NO_INPUT, LONG).player.y).toBe(y)
      }
    },
  )

  it("goes on through a platform while down is held", () => {
    const [{ x, y, width }] = PLATFORMS
    const down = { ...NO_INPUT, move: { x: 0, y: 1 } }
    const start = at(alone(), x + width / 2, y)
    expect(step(start, down).player.y).toBeGreaterThan(y)
    expect(after(start, down, LONG).player.y).toBe(FLOOR)
  })

  it("begins past the edge of a platform", () => {
    const [{ x, y }] = PLATFORMS
    const { player } = after(at(alone(), x + 10, y), left, LONG)
    expect(player.y).toBe(FLOOR)
  })
})

/** How far up a jump goes with the button held for some steps. */
const jumpHeight = (heldSteps: number) => {
  let now = step(alone(), jump)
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
    expect(step(alone(), tapJump).player.y).toBeLessThan(FLOOR)
  })

  it("isn't done again by keeping the button down", () => {
    const landed = after(step(alone(), jump), holdJump, LONG)
    expect(landed.player.isStanding).toBe(true)
  })

  it("can't be done in the air", () => {
    const falling = after(
      at(alone(), FIELD.width / 2, 0),
      NO_INPUT,
      LEDGE_STEPS + 1,
    )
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
    const below = at(alone(), x + width / 2, FLOOR)
    expect(after(step(below, jump), holdJump, LONG).player.y).toBe(y)
  })

  it("still counts if it is pressed just before landing", () => {
    const falling = at(alone(), FIELD.width / 2, FLOOR - 250)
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
    let now = step(at(alone(), x, y), NO_INPUT)
    while (now.player.isStanding) now = step(now, left)
    expect(step(now, jump).player.fallSpeed).toBeLessThan(0)
    const late = after(now, NO_INPUT, LEDGE_STEPS)
    expect(step(late, jump).player.fallSpeed).toBeGreaterThan(0)
  })
})

describe("shooting", () => {
  it("fires again and again while the button is held", () => {
    const start = alone()
    expect(step(start, NO_INPUT).bullets).toHaveLength(0)
    expect(step(start, shoot).bullets).toHaveLength(1)
    expect(after(start, shoot, 2).bullets).toHaveLength(1)
    expect(after(start, shoot, FIRE_STEPS + 1).bullets).toHaveLength(2)
  })

  it("works with either of two buttons", () => {
    const { use } = shoot
    expect(step(alone(), { ...NO_INPUT, secondary: use }).bullets).toHaveLength(
      1,
    )
  })

  it("sends a bullet straight ahead, until it is out of the arena", () => {
    const fired = step(step(alone(), left), shoot)
    const next = step(fired, NO_INPUT)
    expect(next.bullets[0].x).toBeLessThan(fired.bullets[0].x)
    expect(next.bullets[0].y).toBe(fired.bullets[0].y)
    expect(after(fired, NO_INPUT, LONG).bullets).toHaveLength(0)
  })

  it("sends it from in front of the player, to either side", () => {
    const { player } = alone()
    for (const facing of [1, -1] as const) {
      const bullet = bulletFrom({ ...player, facing })
      const ahead = (bullet.x - player.x) * facing
      expect(ahead).toBeGreaterThan(PLAYER.width / 2)
    }
  })

  it("hurts the boss, and uses the bullet up", () => {
    let now = step(begun(), shoot)
    while (now.bullets.length > 0) now = step(now, NO_INPUT)
    expect(now.boss.health).toBe(BOSS.health - 1)
  })
})
