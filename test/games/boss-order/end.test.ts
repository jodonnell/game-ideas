import { describe, expect, it } from "vitest"
import { FIRE_STEPS, PLAYER } from "@/src/games/boss-order/sim/player"
import { BOSS } from "@/src/games/boss-order/sim/boss"
import {
  END_STEPS,
  isOver,
  outcome,
  step,
  STOP_STEPS,
  type State,
} from "@/src/games/boss-order/sim/rules"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { after, begun, run, shoot } from "./helpers"

const nearlyWon = (): State => {
  const start = begun()
  return { ...start, boss: { ...start.boss, health: 1 } }
}

const nearlyLost = (): State => {
  const start = begun()
  const x = start.boss.x - BOSS.reach / 2
  return { ...start, player: { ...start.player, x, health: 1 } }
}

const untilOver = (state: State, input: GameInput) => {
  let now = state
  while (!isOver(now)) now = step(now, input)
  return now
}

describe("the end", () => {
  it.each([
    ["broke", nearlyWon()],
    ["won", nearlyLost()],
  ])("says who %s, with the time it took", (word, start) => {
    expect(outcome(start)).toBeNull()
    const over = untilOver(start, shoot)
    const words = outcome(after(over, NO_INPUT, STOP_STEPS.end + END_STEPS.won))
    expect(words).toContain(word)
    expect(words).toContain((over.steps / STEPS_PER_SECOND).toFixed(1))
    expect(outcome(after(over, NO_INPUT, 3 * END_STEPS.won))).toBe(words)
  })

  const wordsAfter = (start: State) =>
    outcome(
      after(untilOver(start, shoot), NO_INPUT, STOP_STEPS.end + END_STEPS.won),
    )

  it("says how much better one could do", () => {
    const start = nearlyWon()
    const hurtBy = (count: number) => {
      const health = PLAYER.health - count
      return wordsAfter({ ...start, player: { ...start.player, health } })
    }
    expect(hurtBy(0)).toContain("unhurt")
    expect(hurtBy(1)).toContain("hurt once")
    expect(hurtBy(3)).toContain("hurt 3 times")
  })

  it("says how much of the boss was left, and never that none was", () => {
    const start = nearlyLost()
    const leaving = (health: number) =>
      wordsAfter({
        ...start,
        player: { ...start.player, untilShot: Infinity },
        boss: { ...start.boss, health },
      })
    expect(leaving(BOSS.health / 2)).toContain("50%")
    expect(leaving(BOSS.health / 1000)).toContain("1%")
  })

  it("is seen before it is told", () => {
    const over = untilOver(nearlyWon(), shoot)
    expect(over.stopped).toBe(STOP_STEPS.end)
    const seen = after(over, NO_INPUT, STOP_STEPS.end)
    expect(seen.stepsOver).toBe(0)
    expect(outcome(seen)).toBeNull()
    expect(step(seen, NO_INPUT).stepsOver).toBe(1)
  })

  it("leaves nothing for a beaten player to do", () => {
    const over = untilOver(nearlyLost(), shoot)
    const later = after(over, { ...run(1), use: shoot.use }, END_STEPS.lost)
    expect(later.player.untilShot).toBe(0)
    expect(later.player.x).toBeLessThanOrEqual(over.player.x)
  })

  it("lets no shot fly through a boss that has won", () => {
    const start = nearlyLost()
    const over = untilOver(start, NO_INPUT)
    const { x, y } = over.boss
    const bullets = [{ x: x - BOSS.reach, y, direction: 1 as const }]
    const later = after({ ...over, bullets }, NO_INPUT, STOP_STEPS.end + 1)
    expect(later.bullets).toEqual([])
  })

  it("forgets what the player still wanted to do", () => {
    const start = nearlyWon()
    const player = { ...start.player, untilShot: FIRE_STEPS }
    const over = untilOver({ ...start, player }, shoot)
    let now = { ...over, player: { ...over.player, shotWanted: true } }
    for (let i = 0; i < STOP_STEPS.end + 2 * FIRE_STEPS; i += 1) {
      const next = step(now, NO_INPUT)
      expect(next.player.untilShot).toBeLessThanOrEqual(now.player.untilShot)
      now = next
    }
  })

  it("lets the boss begin nothing more", () => {
    const start = nearlyLost()
    for (const act of ["sign", "attack"] as const) {
      const boss = {
        ...start.boss,
        health: BOSS.health / 2 - 1,
        act,
        attack: "leap" as const,
        stepsLeft: 1,
      }
      const over = untilOver({ ...start, boss }, NO_INPUT)
      const later = after(over, NO_INPUT, STOP_STEPS.end + 2)
      expect(later.boss.act).toBe("rest")
    }
  })

  it("takes all that is dangerous with it, once the boss is beaten", () => {
    const start = nearlyWon()
    const { x, y } = start.player
    const over = untilOver(
      {
        ...start,
        stones: [{ x, y: 0, speed: 0, wait: STEPS_PER_SECOND }],
        waves: [{ x: start.boss.x, y, direction: 1 }],
      },
      shoot,
    )
    expect(over.boss.health).toBe(0)
    expect(over.stones).toEqual([])
    expect(over.waves).toEqual([])
  })
})
