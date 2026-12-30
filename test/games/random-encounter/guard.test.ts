import { describe, expect, it } from "vitest"
import { ATTACKS, BLOCK_STOP } from "@/src/games/random-encounter/sim/attacks"
import { step, type State } from "@/src/games/random-encounter/sim/rules"
import { NO_INPUT } from "@/src/sim/input"
import {
  after,
  attacking,
  facing,
  HEAVY,
  LIGHT,
  push,
  THROW,
  until,
  withAnother,
} from "./hands"

const NEAR = 150
const CLOSE = 70
const AWAY = push(-1)
const isOver = ({ enemies }: State) => enemies[0].act !== "lunge"
const lost = (before: State, now: State) =>
  before.player.health - now.player.health
/** Long enough for a rush, whether it lands or not */
const RUSH = ATTACKS.lunge.windUp + ATTACKS.lunge.active + 20

describe("holding away", () => {
  it("blocks an attack from the front", () => {
    const start = attacking(facing(NEAR))
    expect(lost(start, after(start, NO_INPUT, RUSH))).toBe(ATTACKS.lunge.damage)
    expect(lost(start, after(start, AWAY, RUSH))).toBe(0)
  })

  it("works with a stick that points up a little", () => {
    const start = attacking(facing(NEAR))
    const slanted = push(-Math.cos(Math.PI / 6), -Math.sin(Math.PI / 6))
    expect(lost(start, after(start, slanted, RUSH))).toBe(0)
    const walking = after(facing(NEAR), slanted, 5)
    expect(walking.player.height).toBe(0)
    expect(after(facing(NEAR), push(-0.7, -0.7), 5).player.height).not.toBe(0)
  })

  it("isn't left for a jump that was asked for before it", () => {
    const isDown = ({ player }: State) => player.height === 0
    const landed = until(step(facing(NEAR), push(0, -1)), isDown)
    const asked = step(landed, push(0, -1))
    const enemies = attacking(asked).enemies.map((each) => ({
      ...each,
      x: asked.player.x + NEAR,
      since: ATTACKS.lunge.windUp - 14,
    }))
    const start = { ...asked, enemies }
    expect(lost(start, after(start, AWAY, RUSH))).toBe(0)
  })

  it("walks away as long as nothing is about to hit", () => {
    const start = attacking(facing(NEAR))
    const walked = after(start, AWAY, 10)
    expect(walked.player.x).toBeLessThan(start.player.x)
    expect(walked.player.act).toBe("free")
    const blocking = until(walked, ({ player }) => player.act === "guard", AWAY)
    expect(after(blocking, AWAY, 3).player.x).toBe(blocking.player.x)
  })

  it("turns to an attack from behind, also with someone else in front", () => {
    const crowd = withAnother(facing(NEAR), -NEAR)
    const walking = step(crowd, AWAY)
    expect(walking.player.facing).toBe(-1)
    const start = attacking(walking)
    const now = until(start, ({ player }) => player.act === "guard", AWAY)
    expect(now.player.facing).toBe(1)
    expect(lost(start, after(now, AWAY, RUSH))).toBe(0)
  })

  it("covers only the side that they face", () => {
    const both = attacking(attacking(withAnother(facing(NEAR), -NEAR), 0), 1)
    expect(lost(both, after(both, AWAY, RUSH))).toBe(ATTACKS.lunge.damage)
  })

  it("gives way to a blow at whoever is on the side that is pushed", () => {
    const crowd = withAnother(facing(CLOSE), -NEAR)
    const start = attacking(crowd, 1)
    const now = until(start, ({ player }) => player.act === "guard", push(1))
    expect(now.player.facing).toBe(-1)
    const input = { ...HEAVY, move: push(1).move }
    expect(step(now, input).player).toMatchObject({ act: "heavy", facing: 1 })
  })

  it("comes in time after any blow that began before the attack did", () => {
    for (const input of [LIGHT, HEAVY, THROW]) {
      for (const target of [CLOSE, NEAR * 2]) {
        const crowd = withAnother(facing(target), -CLOSE)
        const start = step(attacking(crowd, 1), input)
        expect(lost(crowd, after(start, push(1), RUSH + 30))).toBe(0)
      }
    }
  })

  it("ends as soon as they let go", () => {
    const start = attacking(facing(NEAR))
    const now = until(start, ({ player }) => player.act === "guard", AWAY)
    expect(step(now, NO_INPUT).player.act).toBe("free")
  })

  it("breaks off a light blow that has landed on somebody who goes on", () => {
    const start = after(attacking(facing(CLOSE)), NO_INPUT, 18)
    const hit = until(step(start, LIGHT), ({ landed }) => landed.length > 0)
    expect(hit.enemies[0].act).toBe("lunge")
    const now = until(hit, ({ player }) => player.act !== "light", AWAY)
    expect(now.player.act).toBe("guard")
    expect(lost(start, after(now, AWAY, RUSH))).toBe(0)
  })

  it("doesn't break off a blow at nothing", () => {
    const start = attacking(facing(NEAR))
    const waited = after(start, NO_INPUT, ATTACKS.lunge.windUp - 8)
    const now = after(step(waited, LIGHT), AWAY, RUSH)
    expect(lost(start, now)).toBe(ATTACKS.lunge.damage)
  })

  it("faces the only enemy while walking away from them", () => {
    expect(after(facing(NEAR), AWAY, 10).player.facing).toBe(1)
  })
})

describe("being hit", () => {
  it("leaves the player a moment in which nothing hits them", () => {
    const start = attacking(facing(NEAR))
    const hurt = until(start, ({ player }) => player.act === "stunned")
    const up = until(hurt, ({ player }) => player.act === "free")
    // Somebody is upon them just then.
    const [slime] = attacking(up).enemies
    const leaping = { ...slime, x: up.player.x + NEAR, facing: -1 as const }
    const soon = {
      ...up,
      enemies: [{ ...leaping, since: ATTACKS.lunge.windUp - 1 }],
    }
    expect(lost(up, after(soon, NO_INPUT, 20))).toBe(0)
  })
})

describe("a slime", () => {
  it("comes closer, and rushes, by itself", () => {
    const start = { ...facing(500), calm: 0 }
    const rushing = until(start, ({ enemies }) => enemies[0].act === "lunge")
    expect(rushing.enemies[0].x).toBeLessThan(start.enemies[0].x)
    expect(lost(start, after(rushing, NO_INPUT, RUSH))).toBe(
      ATTACKS.lunge.damage,
    )
  })

  it("can be jumped over", () => {
    const start = attacking(facing(NEAR))
    const waited = after(start, NO_INPUT, ATTACKS.lunge.windUp - 6)
    const over = after(after(waited, push(0, -1), 1), NO_INPUT, RUSH)
    expect(lost(start, over)).toBe(0)
  })

  it("can be jumped over out of a block", () => {
    const start = attacking(facing(NEAR))
    const guarding = until(start, ({ player }) => player.act === "guard", AWAY)
    const up = after(guarding, push(-1, -1), 2)
    expect(up.player.height).toBeGreaterThan(0)
  })

  it("is dazed by a block, for long enough to walk up and hit it hard", () => {
    const start = { ...attacking(facing(NEAR)), calm: 0 }
    const blocked = until(start, isOver, AWAY)
    const isNear = ({ player, enemies }: State) =>
      enemies[0].x - player.x < ATTACKS.heavy.reach
    // Not at once: whoever blocked has to see it first.
    const back = until(
      after(blocked, NO_INPUT, BLOCK_STOP + 20),
      isNear,
      push(1),
    )
    const winding = after(step(back, HEAVY), NO_INPUT, ATTACKS.heavy.windUp - 2)
    expect(winding.enemies[0].act).toBe("stunned")
    expect(step(step(winding, NO_INPUT), NO_INPUT).enemies[0].act).toBe("flung")
  })
})
