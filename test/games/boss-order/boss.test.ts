import { describe, expect, it } from "vitest"
import { FLOOR, PLATFORMS } from "@/src/games/boss-order/sim/arena"
import {
  BOSS,
  newBoss,
  signSteps,
  stepBoss,
  type Attack,
  type Boss,
} from "@/src/games/boss-order/sim/boss"
import { PLAYER } from "@/src/games/boss-order/sim/player"
import { begin, step, type State } from "@/src/games/boss-order/sim/rules"
import { FIELD } from "@/src/sim/field"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"

const LONG = 5 * STEPS_PER_SECOND
const jump: GameInput = {
  ...NO_INPUT,
  primary: { isDown: true, isPressed: true, isReleased: false },
}
const holdJump: GameInput = {
  ...NO_INPUT,
  primary: { isDown: true, isPressed: false, isReleased: false },
}
/** The boss as it begins to give the sign of an attack. */
const about = (attack: Attack, health: number = BOSS.health): State => {
  const start = begin(1)
  const boss: Boss = {
    ...start.boss,
    health,
    act: "sign",
    attack,
    stepsLeft: signSteps({ ...start.boss, health }),
    facing: -1,
  }
  return { ...start, boss }
}

/** Plays until the attack is over, and says whether the player was hurt. */
const isHurtBy = (start: State, hands: (state: State) => GameInput) => {
  let now = start
  for (let i = 0; i < LONG && now.boss.act !== "rest"; i += 1) {
    now = step(now, hands(now))
  }
  return now.player.health < PLAYER.health
}

describe("rolling", () => {
  it("comes only after its sign, during which the boss stays", () => {
    const start = about("roll")
    let now = start
    for (let i = 0; i < start.boss.stepsLeft; i += 1) {
      expect(now.boss.x).toBe(start.boss.x)
      now = step(now, NO_INPUT)
    }
    expect(step(now, NO_INPUT).boss.x).toBeLessThan(start.boss.x)
  })

  it("goes on to the wall", () => {
    let boss = about("roll").boss
    while (boss.act !== "rest") boss = stepBoss(boss, FIELD.width / 4)
    expect(boss.x).toBe(BOSS.reach)
  })

  it("hurts whoever stays where they are", () => {
    expect(isHurtBy(about("roll"), () => NO_INPUT)).toBe(true)
  })

  it("can be jumped over", () => {
    const hands = ({ player, boss }: State) => {
      if (!player.isStanding) return holdJump
      const isNear = boss.act === "attack" && boss.x - player.x < 3 * BOSS.reach
      return isNear && boss.x > player.x ? jump : NO_INPUT
    }
    expect(isHurtBy(about("roll"), hands)).toBe(false)
  })

  it("goes under a platform", () => {
    const start = about("roll")
    const [{ x, y, width }] = PLATFORMS
    const player = { ...start.player, x: x + width / 2, y }
    expect(isHurtBy({ ...start, player }, () => NO_INPUT)).toBe(false)
  })
})

describe("the boss", () => {
  it("turns to the player for a roll, unless a wall is in the way", () => {
    const next = (x: number, playerX: number) => {
      let boss: Boss = { ...newBoss(x), attack: "roll" }
      while (boss.act === "rest") boss = stepBoss(boss, playerX)
      return boss.facing
    }
    const middle = FIELD.width / 2
    expect(next(middle, middle - 200)).toBe(-1)
    expect(next(middle, middle + 200)).toBe(1)
    expect(next(BOSS.reach, 0)).toBe(1)
    expect(next(FIELD.width - BOSS.reach, FIELD.width)).toBe(-1)
  })

  it("stands on the floor", () => {
    expect(begin(1).boss.y + BOSS.reach).toBe(FLOOR)
  })
})
