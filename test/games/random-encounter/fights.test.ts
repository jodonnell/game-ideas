import { describe, expect, it } from "vitest"
import { arrivesAt, LAST_FIGHT } from "@/src/games/random-encounter/sim/fights"
import {
  begin,
  outcome,
  step,
  type State,
} from "@/src/games/random-encounter/sim/rules"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { playWell } from "./bot"
import { after, facing, LIGHT, push, until } from "./hands"

const LONG = 180 * STEPS_PER_SECOND

const play = (seed: number, choose: (state: State) => GameInput) => {
  const seen = [begin(seed)]
  while (outcome(seen[seen.length - 1]) === null && seen.length < LONG) {
    const now = seen[seen.length - 1]
    seen.push(step(now, choose(now)))
  }
  return seen
}

/** Everybody but the player is beaten. */
const won = (state: State): State => ({
  ...state,
  enemies: state.enemies.map((each) => ({ ...each, health: 0 })),
})

const attacksAtOnce = ({ enemies, player }: State) =>
  enemies.map((each) => ({ ...each, rest: 0, x: player.x + 150 }))

describe("the three fights", () => {
  it("can be won, and then it says so, with the time", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const seen = play(seed, playWell)
      expect(outcome(seen[seen.length - 1])).toMatch(/won.*\d/i)
    }
  })

  it("can be won against each kind by itself", () => {
    for (const kind of ["slime", "knight", "mage"] as const) {
      const alone = { ...facing(200, kind), calm: 0 }
      const over = until(alone, ({ decided }) => decided > 0, playWell)
      expect(over.player.health).toBeGreaterThan(0)
    }
  })

  it("are short when played well", () => {
    for (const seed of [1, 2, 3]) {
      const seen = play(seed, playWell)
      for (const fight of [0, 1, 2]) {
        const steps = seen.filter((s) => s.fight === fight && s.decided === 0)
        expect(steps.length / STEPS_PER_SECOND).toBeLessThan(20)
      }
    }
  })

  it("are against one, two and three, with health carried over", () => {
    const seen = play(1, playWell)
    const starts = seen.filter(
      ({ fight }, i) => i === 0 || fight !== seen[i - 1].fight,
    )
    expect(starts.map(({ enemies }) => enemies.length)).toEqual([1, 2, 3])
    const hurt = { ...begin(1), player: { ...begin(1).player, health: 20 } }
    const now = until(won(hurt), ({ fight }) => fight === 1)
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

  it("leave everybody alone until they have come in", () => {
    const close = (state: State): State => ({
      ...state,
      enemies: state.enemies.map((each) => ({
        ...each,
        x: state.player.x + 60,
      })),
    })
    const start = close(begin(1))
    const [{ health }] = start.enemies
    const [slime] = after(start, LIGHT, arrivesAt(1)).enemies
    expect(slime.health).toBe(health)
    expect(after(start, LIGHT, begin(1).calm).enemies[0].health).toBeLessThan(
      health,
    )
    // They are all there before any of them may attack.
    expect(arrivesAt(LAST_FIGHT + 1)).toBeLessThan(begin(1).calm)
  })

  it("begin with a slime that gives more time than the next one", () => {
    const winding = (from: State) =>
      until(from, ({ enemies }) => enemies[0].act === "lunge").enemies[0].since
    const start = begin(1)
    const next = until(won(start), ({ fight }) => fight === 1)
    expect(winding(start)).toBeLessThan(winding(next))
  })

  it("leave the winner standing there, whatever is pressed", () => {
    const said = { ...push(1), primary: LIGHT.primary }
    const seen = [step(won(begin(1)), said)]
    while (seen[seen.length - 1].fight === 0) {
      seen.push(step(seen[seen.length - 1], said))
    }
    const posing = seen.filter(({ fight }) => fight === 0)
    expect(new Set(posing.map(({ player }) => player.act))).toEqual(
      new Set(["free"]),
    )
    expect(new Set(posing.map(({ player }) => player.x)).size).toBe(1)
  })

  it("don't begin with a jump for whoever still holds up", () => {
    const up = push(0, -1)
    const next = until(won(begin(1)), ({ fight }) => fight === 1, up)
    expect(after(next, up, 5).player.height).toBe(0)
  })

  it("give no more health back than there was", () => {
    const start = begin(1)
    const next = until(won(start), ({ fight }) => fight === 1)
    expect(next.player.health).toBe(start.player.health)
  })

  it("count the time only until they are decided", () => {
    const seen = play(1, () => NO_INPUT)
    const decided = seen.find(({ player }) => player.health === 0) ?? seen[0]
    expect(seen[seen.length - 1].time).toBe(decided.time)
  })

  it("are lost if both sides fall at once", () => {
    const start = begin(1)
    const none = won({ ...start, player: { ...start.player, health: 0 } })
    const last = until(none, (now) => outcome(now) !== null)
    expect(outcome(last)).toMatch(/beaten/i)
  })

  it("come from both sides once there are several", () => {
    const seen = play(2, playWell)
    for (const several of [1, 2]) {
      const [{ player, enemies }] = seen.filter(
        ({ fight }) => fight === several,
      )
      const sides = enemies.map(({ x }) => Math.sign(x - player.x))
      expect(new Set(sides).size).toBe(2)
    }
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
