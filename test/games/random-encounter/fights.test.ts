import { describe, expect, it } from "vitest"
import {
  begin,
  outcome,
  step,
  type State,
} from "@/src/games/random-encounter/sim/rules"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { playWell } from "./bot"
import { after } from "./hands"

const LONG = 180 * STEPS_PER_SECOND

const play = (seed: number, choose: (state: State) => GameInput) => {
  const seen = [begin(seed)]
  while (outcome(seen[seen.length - 1]) === null && seen.length < LONG) {
    const now = seen[seen.length - 1]
    seen.push(step(now, choose(now)))
  }
  return seen
}

const attacksAtOnce = ({ enemies, player }: State) =>
  enemies.map((each) => ({ ...each, rest: 0, x: player.x + 150 }))

describe("the three fights", () => {
  it("can be won, and then it says so, with the time", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const seen = play(seed, playWell)
      expect(outcome(seen[seen.length - 1])).toMatch(/won.*\d/i)
    }
  })

  it("are against one, two and three, with health carried over", () => {
    const seen = play(1, playWell)
    const starts = seen.filter(
      ({ fight }, i) => i === 0 || fight !== seen[i - 1].fight,
    )
    expect(starts.map(({ enemies }) => enemies.length)).toEqual([1, 2, 3])
    const hurt = { ...begin(1), player: { ...begin(1).player, health: 20 } }
    const beaten = {
      ...hurt,
      enemies: hurt.enemies.map((each) => ({ ...each, health: 0 })),
    }
    let now: State = beaten
    while (now.fight === 0) now = step(now, NO_INPUT)
    expect(now.player.health).toBeGreaterThan(20)
    expect(now.player.health).toBeLessThan(begin(1).player.health)
  })

  it("begin with a moment to look at who is there", () => {
    const { calm } = begin(1)
    expect(calm).toBeGreaterThan(20)
    const ready = { ...begin(1), enemies: attacksAtOnce(begin(1)) }
    expect(after(ready, NO_INPUT, calm).enemies[0].act).toBe("free")
    expect(after(ready, NO_INPUT, calm + 1).enemies[0].act).toBe("lunge")
  })

  it("come from both sides once there are several", () => {
    const seen = play(2, playWell)
    const { player, enemies } = seen.find(({ fight }) => fight === 1) ?? seen[0]
    const sides = enemies.map(({ x }) => Math.sign(x - player.x))
    expect(new Set(sides).size).toBe(2)
  })

  it("are lost by doing nothing, and then it says so, with the time", () => {
    const seen = play(1, () => NO_INPUT)
    const last = seen[seen.length - 1]
    expect(last.player.health).toBe(0)
    expect(outcome(last)).toMatch(/beaten.*\d/i)
    const later = step(step(last, NO_INPUT), NO_INPUT)
    expect(outcome(later)).toBe(outcome(last))
  })

  it("begin the same way with the same seed, and otherwise differently", () => {
    expect(begin(7)).toEqual(begin(7))
    const places = [1, 2, 3, 4, 5, 6].map((seed) =>
      Math.abs(begin(seed).enemies[0].x - begin(seed).player.x),
    )
    expect(new Set(places).size).toBeGreaterThan(3)
    const sides = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((seed) =>
      Math.sign(begin(seed).enemies[0].x - begin(seed).player.x),
    )
    expect(new Set(sides).size).toBe(2)
  })
})
