import { describe, expect, it } from "vitest"
import { ATTACKS } from "@/src/games/random-encounter/sim/attacks"
import { attackOf } from "@/src/games/random-encounter/sim/fighter"
import { step, type State } from "@/src/games/random-encounter/sim/rules"
import { NO_INPUT } from "@/src/sim/input"
import {
  after,
  attacking,
  facing,
  push,
  REACTION,
  until,
  withAnother,
} from "./hands"

const crowd = (seed: number): State => {
  const all = withAnother(
    withAnother(facing(200, "slime"), -250, "knight"),
    500,
    "mage",
  )
  // Nothing hits this player, so that the enemies go on and on.
  const player = { ...all.player, grace: Infinity }
  return { ...all, player, calm: 0, random: seed }
}

/** Who could hit the player just now, by an attack or a shot of theirs. */
const dangers = ({ enemies, shots, player }: State): number[] => [
  ...enemies.flatMap((each) => {
    const attack = attackOf(each)
    if (!attack || each.act === "cast") return []
    const { windUp, active } = attack
    return each.since >= windUp && each.since < windUp + active ? each.id : []
  }),
  ...shots.flatMap(({ x, from }) => (Math.abs(x - player.x) < 40 ? from : [])),
]

describe("a crowd", () => {
  it("takes turns, so that there is time to answer each attack", () => {
    for (const seed of [1, 2, 3]) {
      let now = crowd(seed)
      let last = { who: 0, at: -Infinity }
      const attackers = new Set<number>()
      for (let at = 0; at < 1500; at += 1) {
        now = step(now, NO_INPUT)
        if (now.stop > 0) continue
        const who = dangers(now)
        expect(who.length).toBeLessThan(2)
        if (who.length === 0) continue
        if (who[0] !== last.who) expect(at - last.at).toBeGreaterThan(REACTION)
        last = { who: who[0], at }
        attackers.add(who[0])
      }
      expect(attackers.size).toBe(3)
    }
  })

  it("lets the player get up before anybody attacks again", () => {
    const start = attacking(withAnother(facing(80, "knight"), -200, "slime"))
    const down = until(start, ({ player }) => player.act === "down")
    const up = until(
      { ...down, calm: 0 },
      ({ player }) => player.act !== "down",
    )
    expect(up.enemies.map(({ act }) => act)).not.toContain("lunge")
  })

  it("doesn't begin on a player who would come down too late to answer", () => {
    const enemies = facing(150).enemies.map((each) => ({ ...each, rest: 0 }))
    const start = { ...facing(150), calm: 0, enemies }
    // The first push is a jump, whatever they do in that step.
    const up = { ...step(start, push(0, -1)), enemies }
    const begun = until(up, ({ enemies: [each] }) => each.act === "lunge")
    const inTime = after(begun, NO_INPUT, ATTACKS.lunge.windUp - REACTION)
    expect(inTime.player.height).toBe(0)
  })

  it("isn't hurt by a player who is knocked into it", () => {
    const start = attacking(withAnother(facing(60, "knight"), -90, "slime"))
    const flung = until(start, ({ player }) => player.act === "flung")
    const lying = until(flung, ({ player }) => player.act === "down")
    expect(lying.enemies[1].health).toBe(start.enemies[1].health)
  })

  it("its attacks hit whoever is in their way", () => {
    const start = attacking(withAnother(facing(140, "knight"), 60, "slime"))
    const swung = after(start, NO_INPUT, ATTACKS.swing.windUp + 5)
    expect(swung.enemies[1].health).toBeLessThan(start.enemies[1].health)
  })
})
