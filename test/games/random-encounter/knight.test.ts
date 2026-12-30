import { describe, expect, it } from "vitest"
import { ATTACKS } from "@/src/games/random-encounter/sim/attacks"
import { step, type State } from "@/src/games/random-encounter/sim/rules"
import { NO_INPUT } from "@/src/sim/input"
import {
  after,
  attacking,
  doMove,
  facing,
  HEAVY,
  LIGHT,
  push,
  THROW,
  until,
  withAnother,
} from "./hands"

const CLOSE = 70
const { windUp, active, recover } = ATTACKS.swing
const SWING = windUp + active + recover
const lost = (before: State, now: State) =>
  before.enemies[0].health - now.enemies[0].health
const hurt = (before: State, now: State) =>
  before.player.health - now.player.health

describe("a knight", () => {
  it("blocks light and heavy from the front, also while he swings", () => {
    const start = facing(CLOSE, "knight")
    for (const each of [start, attacking(start)]) {
      expect(lost(each, doMove(each, LIGHT))).toBe(0)
      expect(lost(each, doMove(each, HEAVY))).toBe(0)
    }
  })

  it("a light one that he blocks leads into nothing", () => {
    const start = step(facing(CLOSE, "knight"), LIGHT)
    const blocked = until(start, ({ stop }) => stop > 0)
    const done = until(blocked, ({ stop }) => stop === 0, HEAVY)
    expect(after(done, NO_INPUT, 2).player.act).toBe("light")
  })

  it("doesn't spoil a light one that somebody else took", () => {
    const start = step(
      withAnother(facing(CLOSE, "slime"), CLOSE + 10, "knight"),
      LIGHT,
    )
    const hit = until(start, ({ stop }) => stop > 0)
    expect(hit.landed.map(({ isBlocked }) => isBlocked)).toEqual([false, true])
    const done = until(hit, ({ stop }) => stop === 0, HEAVY)
    expect(after(done, NO_INPUT, 2).player.act).toBe("heavy")
  })

  it("can be thrown, and has no shield from then on", () => {
    const start = facing(CLOSE, "knight")
    const thrown = until(
      doMove(start, THROW),
      ({ enemies }) => enemies[0].act === "free",
    )
    expect(lost(start, thrown)).toBeGreaterThan(0)
    // Once the moment is over in which nothing hits them
    const [knight] = thrown.enemies.map((each) => ({ ...each, grace: 0 }))
    const again = {
      ...thrown,
      enemies: [knight],
      player: { ...thrown.player, x: knight.x - CLOSE },
    }
    expect(lost(again, doMove(again, LIGHT))).toBe(ATTACKS.light.damage)
  })

  it("is open from behind", () => {
    const start = facing(CLOSE, "knight")
    const [knight] = start.enemies
    const behind = { ...start, enemies: [{ ...knight, facing: 1 as const }] }
    expect(lost(behind, doMove(behind, LIGHT))).toBe(ATTACKS.light.damage)
  })

  it("loses his shield too when somebody is thrown into him", () => {
    const start = withAnother(facing(220, "knight"), CLOSE)
    const now = after(step(start, THROW), NO_INPUT, 120)
    expect(lost(start, now)).toBeGreaterThan(0)
    expect(now.enemies[0].hasShield).toBe(false)
  })

  it("comes closer and swings, which can be blocked", () => {
    const start = { ...facing(400, "knight"), calm: 0 }
    const swinging = until(start, ({ enemies }) => enemies[0].act === "swing")
    expect(hurt(start, after(swinging, NO_INPUT, SWING))).toBe(
      ATTACKS.swing.damage,
    )
    expect(hurt(start, after(swinging, push(-1), SWING))).toBe(0)
  })

  it("his swing can be jumped, and walked away from", () => {
    const start = attacking(facing(CLOSE, "knight"))
    const waited = after(start, NO_INPUT, windUp - 10)
    const jumped = after(step(waited, push(0, -1)), NO_INPUT, SWING)
    expect(hurt(start, jumped)).toBe(0)
    const away = after(start, push(-1), windUp - 2)
    expect(away.player.act).toBe("free")
    expect(hurt(start, after(away, NO_INPUT, SWING))).toBe(0)
  })

  it("knocks the player down, who gets up again", () => {
    const start = attacking(facing(CLOSE, "knight"))
    const down = until(start, ({ player }) => player.act === "down")
    expect(
      until(down, ({ player }) => player.act === "free").player.height,
    ).toBe(0)
  })
})
