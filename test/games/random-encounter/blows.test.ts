import { describe, expect, it } from "vitest"
import { ATTACKS, MOST_LIGHTS } from "@/src/games/random-encounter/sim/attacks"
import { BODIES } from "@/src/games/random-encounter/sim/fighter"
import { begin, step, type State } from "@/src/games/random-encounter/sim/rules"
import { NO_INPUT } from "@/src/sim/input"
import {
  after,
  doMove,
  facing,
  HEAVY,
  LIGHT,
  push,
  until,
  withAnother,
} from "./hands"

const CLOSE = 70
const lost = (before: State, now: State) =>
  before.enemies[0].health - now.enemies[0].health
const isHurt = ({ enemies }: State) => enemies[0].act !== "free"

describe("light and heavy", () => {
  it("hurt whoever is within reach, after a wind-up", () => {
    for (const [input, attack] of [
      [LIGHT, ATTACKS.light],
      [HEAVY, ATTACKS.heavy],
    ] as const) {
      const start = facing(CLOSE)
      // The step of the press is the first of the wind-up.
      const winding = after(step(start, input), NO_INPUT, attack.windUp - 2)
      expect(lost(start, winding)).toBe(0)
      expect(lost(start, doMove(start, input))).toBe(attack.damage)
    }
  })

  it("miss whoever is too far away, or behind", () => {
    const far = facing(ATTACKS.heavy.reach + 100)
    expect(lost(far, doMove(far, HEAVY))).toBe(0)
    const { player, enemies, ...rest } = facing(CLOSE)
    const other = { ...enemies[0], id: 2, x: player.x - CLOSE }
    const between = { ...rest, player, enemies: [other, ...enemies] }
    expect(lost(between, doMove(between, LIGHT))).toBe(0)
  })

  it("light stops them where they are, and heavy knocks them off their feet", () => {
    const start = facing(CLOSE)
    expect(until(step(start, LIGHT), isHurt).enemies[0].act).toBe("stunned")
    const flung = until(step(start, HEAVY), isHurt)
    expect(flung.enemies[0].act).toBe("flung")
    const up = until(flung, ({ enemies }) => enemies[0].act === "free")
    expect(up.enemies[0].height).toBe(0)
    expect(up.enemies[0].x).toBeGreaterThan(start.enemies[0].x + CLOSE)
  })

  it("everything stops for a moment as a blow lands, longer for a heavy one", () => {
    const hit = (input: typeof LIGHT) =>
      until(step(facing(CLOSE), input), isHurt)
    const light = hit(LIGHT)
    expect(light.stop).toBeGreaterThan(0)
    expect(hit(HEAVY).stop).toBeGreaterThan(light.stop)
    const next = step(light, push(1))
    expect(next.player).toEqual(light.player)
    expect(next.enemies).toEqual(light.enemies)
  })

  it("light leads into heavy once it lands, before they can do anything", () => {
    const hit = until(step(facing(CLOSE), LIGHT), isHurt)
    const both = until(
      step(hit, HEAVY),
      ({ enemies }) => enemies[0].act !== "stunned",
    )
    expect(both.enemies[0].act).toBe("flung")
  })

  it("the whole row and a heavy one land, if the first one did", () => {
    const { half } = BODIES.slime
    for (const distance of [half + 20, CLOSE, ATTACKS.light.reach + half - 4]) {
      const start = facing(distance)
      let now = until(step(start, LIGHT), isHurt)
      for (let i = 1; i < MOST_LIGHTS; i += 1) {
        now = until(step(now, LIGHT), ({ landed }) => landed.length > 0)
      }
      now = until(
        step(now, HEAVY),
        ({ enemies }) => enemies[0].act !== "stunned",
      )
      expect(now.enemies[0].act).toBe("flung")
    }
  })

  it("light leads into nothing if it misses", () => {
    const { light } = ATTACKS
    const missed = after(
      step(begin(1), LIGHT),
      NO_INPUT,
      light.windUp + light.active,
    )
    expect(step(missed, HEAVY).player.act).toBe("light")
  })

  it("only so many light ones follow each other before they get away", () => {
    let now = facing(CLOSE)
    const start = now
    // Pressing as fast as can be
    now = until(step(now, LIGHT), isHurt)
    now = until(now, ({ enemies }) => enemies[0].act === "free", LIGHT)
    expect(lost(start, now)).toBe(MOST_LIGHTS * ATTACKS.light.damage)
  })

  it("remembers a press that comes a little early", () => {
    const { windUp, active, recover } = ATTACKS.heavy
    const almost = after(
      step(begin(1), HEAVY),
      NO_INPUT,
      windUp + active + recover - 4,
    )
    expect(almost.player.act).toBe("heavy")
    expect(after(step(almost, LIGHT), NO_INPUT, 4).player.act).toBe("light")
  })

  it("remembers a press that comes while all is stopped", () => {
    const hit = until(step(facing(CLOSE), LIGHT), isHurt)
    const pressed = step(hit, HEAVY)
    expect(pressed.stop).toBeGreaterThan(0)
    expect(until(pressed, (now) => now.player.act !== "light").player.act).toBe(
      "heavy",
    )
  })
})

describe("whoever gets up again", () => {
  it("can't be hit at once, and wants to get even", () => {
    const flung = until(step(facing(CLOSE), HEAVY), isHurt)
    const up = until(flung, ({ enemies }) => enemies[0].act === "free")
    const over = { ...up, player: { ...up.player, x: up.enemies[0].x - CLOSE } }
    const { windUp, active } = ATTACKS.light
    const now = after(step(over, LIGHT), NO_INPUT, windUp + active - 1)
    expect(lost(over, now)).toBe(0)
    const angry = step(step({ ...over, calm: 0 }, NO_INPUT), NO_INPUT)
    expect(angry.enemies[0].act).toBe("lunge")
  })
})

describe("a kick", () => {
  const jumping = (state: State) => after(state, push(0, -1), 26)

  it("is what either button does in the air", () => {
    expect(step(jumping(begin(1)), LIGHT).player.act).toBe("kick")
    expect(step(jumping(begin(1)), HEAVY).player.act).toBe("kick")
  })

  it("hurts someone on the floor, on the way down", () => {
    const start = facing(CLOSE)
    const landed = doMove(jumping(start), LIGHT)
    expect(landed.player.height).toBe(0)
    expect(lost(start, landed)).toBe(ATTACKS.kick.damage)
  })

  it("leads on as soon as they are down again, if it landed", () => {
    const hit = until(step(jumping(facing(CLOSE)), LIGHT), isHurt)
    const down = until(hit, ({ player }) => player.height === 0)
    const next = step(down, LIGHT)
    expect(next.player.act).toBe("light")
    expect(next.enemies[0].act).toBe("stunned")
  })

  it("becomes a blow on the floor when they are nearly down", () => {
    const start = facing(CLOSE)
    const isDown = ({ player }: State) => player.height === 0
    const falling = jumping(start)
    let steps = 0
    while (!isDown(after(falling, NO_INPUT, steps))) steps += 1
    for (let left = 1; left <= ATTACKS.kick.windUp; left += 1) {
      const late = after(falling, NO_INPUT, steps - left)
      const hit = until(step(late, LIGHT), isHurt)
      expect(lost(start, hit)).toBe(ATTACKS.light.damage)
    }
  })

  it("costs a moment after a miss, in which nothing else can be done", () => {
    const isDown = ({ player }: State) => player.height === 0
    const kicked = until(step(jumping(begin(1)), LIGHT), isDown)
    expect(after(kicked, push(1), 5).player.x).toBe(kicked.player.x)
    const jumped = until(jumping(begin(1)), isDown)
    expect(step(jumped, push(1)).player.x).not.toBe(jumped.player.x)
  })
})

describe("standing in the way", () => {
  it("nobody walks through anybody on the floor", () => {
    const now = after(facing(CLOSE), push(1), 200)
    expect(now.enemies[0].x).toBeGreaterThan(now.player.x)
  })

  it("but over those who lie there", () => {
    const flung = until(step(facing(CLOSE), HEAVY), isHurt)
    const beaten = {
      ...flung,
      enemies: [{ ...flung.enemies[0], health: 0 }],
    }
    // The fight goes on, with somebody far behind.
    const walked = after(withAnother(beaten, -400), push(1), 200)
    expect(walked.player.x).toBeGreaterThan(walked.enemies[0].x)
  })

  it("the player can jump over them", () => {
    const start = facing(CLOSE)
    const over = until(
      after(start, push(0.7, -0.7), 5),
      ({ player }) => player.height === 0,
      push(1),
    )
    expect(over.player.x).toBeGreaterThan(over.enemies[0].x)
  })
})
