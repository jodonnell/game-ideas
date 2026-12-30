import { describe, expect, it } from "vitest"
import { ATTACKS } from "@/src/games/random-encounter/sim/attacks"
import { WALL } from "@/src/games/random-encounter/sim/fighter"
import { step, type State } from "@/src/games/random-encounter/sim/rules"
import { FIELD } from "@/src/sim/field"
import { NO_INPUT } from "@/src/sim/input"
import {
  after,
  attacking,
  facing,
  LIGHT,
  push,
  until,
  withAnother,
} from "./hands"

const FAR = 450
const hurt = (before: State, now: State) =>
  before.player.health - now.player.health
const hasShot = ({ shots }: State) => shots.length > 0
const isShotGone = ({ shots }: State) => shots.length === 0
const isNear = ({ shots, player }: State) => shots[0].x - player.x < 130

describe("a mage", () => {
  it("shoots from afar after a wind-up", () => {
    const start = attacking(facing(FAR, "mage"))
    const winding = after(start, NO_INPUT, ATTACKS.cast.windUp - 1)
    expect(hasShot(winding)).toBe(false)
    const over = until(until(start, hasShot), isShotGone)
    expect(hurt(start, over)).toBe(ATTACKS.cast.damage)
  })

  it("his shot can be blocked", () => {
    const start = attacking(facing(FAR, "mage"))
    const shot = until(start, hasShot)
    expect(hurt(start, until(shot, isShotGone, push(-1)))).toBe(0)
  })

  it("his shot can be blocked at the wall, however near he is", () => {
    const near = attacking(facing(50, "mage"))
    const start = {
      ...near,
      player: { ...near.player, x: WALL },
      enemies: near.enemies.map((each) => ({ ...each, x: WALL + 50 })),
    }
    const over = after(start, push(-1), ATTACKS.cast.windUp + 10)
    expect(hasShot(over)).toBe(false)
    expect(hurt(start, over)).toBe(0)
  })

  it("his shot can be jumped, and flies on out of the field", () => {
    const start = attacking(facing(FAR, "mage"))
    const near = until(until(start, hasShot), isNear)
    const jumped = until(step(near, push(0, -1)), isShotGone)
    expect(hurt(start, jumped)).toBe(0)
  })

  it("his shot hits nobody whom it has passed", () => {
    const start = facing(FAR, "mage")
    const { x } = start.player
    const passed = {
      ...start,
      shots: [{ from: 1, x: x - 5, way: -1 as const }],
    }
    expect(hurt(start, until(passed, isShotGone))).toBe(0)
  })

  it("his shot is gone once the fight is won", () => {
    const start = facing(70, "mage")
    const [mage] = start.enemies
    const last = {
      ...start,
      enemies: [{ ...mage, health: 1 }],
      shots: [{ from: mage.id, x: start.player.x - 200, way: 1 as const }],
    }
    const won = until(step(last, LIGHT), ({ decided }) => decided > 0)
    expect(won.enemies[0].health).toBe(0)
    expect(hasShot(won)).toBe(false)
  })

  it("shoots nothing if he is hit first", () => {
    const start = attacking(facing(70, "mage"))
    const now = after(step(start, LIGHT), NO_INPUT, ATTACKS.cast.windUp)
    expect(hasShot(now)).toBe(false)
  })

  it("hits another enemy who stands in between", () => {
    const start = attacking(withAnother(facing(FAR, "mage"), 200))
    const over = until(until(start, hasShot), isShotGone)
    expect(hurt(start, over)).toBe(0)
    expect(over.enemies[1].health).toBeLessThan(start.enemies[1].health)
  })

  it("stays away, and shoots again and again", () => {
    const start = { ...facing(200, "mage"), calm: 0 }
    const once = until(until(start, hasShot), isShotGone)
    const away = until(once, hasShot)
    expect(away.enemies[0].x).toBeGreaterThan(start.enemies[0].x)
    expect(away.enemies[0].x).toBeLessThan(FIELD.width)
  })
})
