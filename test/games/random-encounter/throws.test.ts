import { describe, expect, it } from "vitest"
import { ATTACKS } from "@/src/games/random-encounter/sim/attacks"
import { step, type State } from "@/src/games/random-encounter/sim/rules"
import { BODIES } from "@/src/games/random-encounter/sim/fighter"
import { NO_INPUT } from "@/src/sim/input"
import {
  after,
  attacking,
  doMove,
  facing,
  HEAVY,
  push,
  REACTION,
  THROW,
  until,
  withAnother,
} from "./hands"

const CLOSE = 60
const isHeld = ({ enemies }: State) => enemies[0].act === "held"
const isLying = ({ enemies }: State) => enemies[0].act === "down"
const lost = (before: State, now: State, who: number) =>
  before.enemies[who].health - now.enemies[who].health

describe("a throw", () => {
  it("picks up whoever is close in front, and throws them that way", () => {
    const start = facing(CLOSE)
    const held = until(step(start, THROW), isHeld)
    expect(held.player.act).toBe("hold")
    const thrown = until(held, isLying)
    expect(thrown.enemies[0].x).toBeGreaterThan(start.enemies[0].x)
    expect(lost(start, thrown, 0)).toBeGreaterThan(0)
  })

  it("throws them behind, if that way is pushed while they are held", () => {
    const start = facing(CLOSE)
    const held = until(step(start, THROW), isHeld)
    // Whoever holds somebody has to see it first.
    const seen = after(held, NO_INPUT, REACTION)
    const thrown = until(seen, isLying, push(-1))
    expect(thrown.enemies[0].x).toBeLessThan(thrown.player.x)
  })

  it("throws them at somebody, also if the way to nobody is still pushed", () => {
    const start = withAnother(facing(CLOSE), -200)
    const held = until(step(start, THROW), isHeld)
    const thrown = until(held, isLying, push(1))
    expect(lost(start, thrown, 1)).toBeGreaterThan(0)
  })

  it("grabs nothing that is out of reach, or down", () => {
    const far = facing(200)
    expect(doMove(far, THROW).enemies[0].act).toBe("free")
    expect(lost(far, doMove(far, THROW), 0)).toBe(0)
    const lying = until(step(facing(CLOSE), HEAVY), isLying)
    const over = {
      ...lying,
      player: { ...lying.player, x: lying.enemies[0].x - CLOSE },
    }
    expect(after(over, THROW, 8).player.act).not.toBe("hold")
  })

  it("isn't answered by anybody until it is done", () => {
    const start = withAnother(facing(CLOSE), -CLOSE)
    const held = until(step(start, THROW), isHeld)
    const isDone = ({ player }: State) => player.act === "free"
    // Whenever the other one leaps
    for (const windUp of [10, 20, 30]) {
      const since = ATTACKS.lunge.windUp - windUp
      const leaping = attacking(held, 1)
      const soon = {
        ...leaping,
        enemies: leaping.enemies.map((each, i) =>
          i === 1 ? { ...each, since } : each,
        ),
      }
      expect(until(soon, isDone).player.health).toBe(start.player.health)
    }
  })

  it("isn't answered just as it is done, either", () => {
    const start = withAnother(facing(CLOSE), -CLOSE)
    const isLetGo = ({ player }: State) => player.act === "letGo"
    const thrown = until(step(start, THROW), isLetGo)
    const [, other] = attacking(thrown, 1).enemies
    // Only the other one is there, about to leap at them.
    const since = ATTACKS.lunge.windUp - 1
    const leaping = {
      ...thrown,
      enemies: [{ ...other, x: thrown.player.x - CLOSE, since }],
    }
    const later = until(leaping, ({ player }) => player.act === "free")
    expect(later.player.health).toBe(start.player.health)
  })

  it("grabs only the nearest", () => {
    const both = until(
      step(withAnother(facing(CLOSE + 10), CLOSE), THROW),
      ({ player }) => player.act === "hold",
    )
    expect(both.enemies.map(({ act }) => act)).toEqual(["free", "held"])
  })

  it("lifts them over the player's head bit by bit", () => {
    const held = until(step(facing(CLOSE), THROW), isHeld)
    const heights = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(
      (steps) => after(held, NO_INPUT, steps).enemies[0].height,
    )
    const top = Math.max(...heights)
    expect(top).toBeGreaterThan(BODIES.player.tall)
    const rises = heights.slice(1).map((height, i) => height - heights[i])
    expect(Math.max(...rises)).toBeLessThan(top / 2)
  })

  it("knocks over whoever they fly into, and hurts both", () => {
    const alone = facing(CLOSE)
    const start = withAnother(alone, 260)
    const thrown = until(step(start, THROW), isLying)
    expect(lost(start, thrown, 1)).toBeGreaterThan(0)
    expect(["flung", "down"]).toContain(thrown.enemies[1].act)
    const aloneThrown = until(step(alone, THROW), isLying)
    expect(lost(start, thrown, 0)).toBeGreaterThan(lost(alone, aloneThrown, 0))
  })

  it("flies over nobody, however near they stand", () => {
    for (const distance of [90, 130, 170, 220, 280]) {
      const start = withAnother(facing(CLOSE), -distance)
      const held = until(step(start, THROW), isHeld)
      const thrown = until(held, isLying, push(-1))
      expect(lost(start, thrown, 1)).toBeGreaterThan(0)
    }
  })
})
