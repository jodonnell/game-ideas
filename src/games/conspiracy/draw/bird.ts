import { Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import type { State } from "../sim/rules"
import { FIELD_MIDDLE } from "./place"
import { mix, ramp, smooth } from "./shapes"

const LINE = 0x14101c
const BACK = 0x7a5340
const WING = 0x5b3c30
const BREAST = 0xff7f4d
const BELLY = 0xfff0dc
const BEAK = 0xffc24d

/** How long it is on its way, and stays when it has sung, in steps */
const FLIES = 40
const RESTS = 14

/** The first who heard of it out there: it sits down on the spoon to sing. */
export const createBird = () => {
  const graphics = new Graphics()

  const paint = (time: number, isFlying: boolean, opens: number) => {
    const swells = 1 + 0.1 * opens
    graphics
      .clear()
      // Its tail goes up with each tone.
      .poly([-14, -20, -44, -26 - 14 * opens, -40, -14 - 14 * opens, -12, -10])
      .fill(WING)
      .stroke({ width: 4, color: LINE, join: "round" })
    if (!isFlying) {
      graphics
        .moveTo(-4, -6)
        .lineTo(-4, 2)
        .moveTo(6, -6)
        .lineTo(6, 2)
        .stroke({ width: 4, color: LINE, cap: "round" })
    }
    const beak = (down: number) =>
      graphics
        .poly([19, -39, 38, -37 + down, 18, -31])
        .fill(BEAK)
        .stroke({ width: 3, color: LINE, join: "round" })
    beak(-9 * opens)
    beak(9 * opens)
    graphics
      .ellipse(0, -22, 21 * swells, 19 * swells)
      .circle(9, -37, 14)
      .fill(LINE)
      .ellipse(0, -22, 18 * swells, 16 * swells)
      .circle(9, -37, 11)
      .fill(BACK)
      .ellipse(8, -20, 11 * swells, 13 * swells)
      .fill(BREAST)
      .ellipse(4, -12, 10, 6)
      .fill(BELLY)
    // It shuts its eyes, as singers do.
    if (opens > 0) {
      graphics
        .moveTo(9, -40)
        .quadraticCurveTo(13, -44, 17, -40)
        .stroke({ width: 3, color: LINE, cap: "round" })
    } else graphics.circle(13, -40, 3.4).fill(LINE)
    const flap = isFlying ? Math.sin(time * 1.1) : 0.35
    graphics
      .poly([
        6,
        -26,
        -16,
        -28 - 26 * flap * (isFlying ? 1 : 0),
        -26,
        -16,
        -4,
        -14,
      ])
      .fill(WING)
      .stroke({ width: 4, color: LINE, join: "round" })
  }

  return {
    graphics,
    /** `since` when it is back, for good this time */
    sit(since: number, perch: Vector) {
      graphics.visible = since > 0
      if (!graphics.visible) return
      const away = 1 - smooth(ramp(since, 0, FLIES))
      graphics.position.set(perch.x + 900 * away, perch.y - 300 * away)
      graphics.scale.set(-0.9, 0.9)
      paint(since, away > 0, 0)
    },
    /** `perch` is where the end of the spoon is. */
    draw({ notes, end }: State, time: number, perch: Vector) {
      const song = end ? notes.filter(({ voice }) => voice === "bird") : []
      const first = song[0]?.at ?? Infinity
      const last = (song.at(-1)?.at ?? 0) + RESTS
      graphics.visible = time > first - FLIES - 8
      if (!graphics.visible) return
      const comes = smooth(ramp(time, first - FLIES - 8, first - 8))
      const goes = ramp(time, last, last + FLIES) ** 1.5
      const isFlying = comes < 1 || goes > 0
      const away = comes < 1 ? 1 - comes : goes
      // In from the sun, and on over their head
      const side = comes < 1 ? 1 : -1
      graphics.position.set(
        mix(perch.x, FIELD_MIDDLE.x + side * 760, away),
        perch.y - 330 * away + 60 * Math.sin(Math.PI * away),
      )
      graphics.scale.set(-1.4, 1.4)

      const sung = song.findLast(({ at }) => at <= time)
      const opens = sung ? 1 - ramp(time, sung.at + 3, sung.at + 8) : 0
      paint(time, isFlying, opens)
    },
  }
}
