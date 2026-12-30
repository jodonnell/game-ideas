import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import type { Cue } from "../sim/course"
import { DARK, hitAt, type Obstacle, OUTLINE } from "./obstacle"
import { mixColors } from "./palette"
import { CLEARANCE, DANGER, GROUND, MARGIN, MET_AT, RUNNER_X } from "./place"
import { mix, pulse, ramp, smooth } from "./shapes"

const HANDLE = 0xb9c0d6
/** Where its lowest prong is, above the ground. */
const LOW = CLEARANCE + 22
const PRONGS = 4
const APART = 34

/**
 * Who has lost a spoon still has a fork. It aims for a while, and then stabs all the
 * way through, at the height where a head would be.
 */
export const createFork = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const graphics = new Graphics()
    // An arm of stone, and a sleeve
    .poly([700, -165, 1500, -200, 1500, 80, 700, 35])
    .fill(0x6d6482)
    .stroke({ width: OUTLINE, color: DARK, join: "round" })
    // The handle
    .moveTo(250, -52)
    .lineTo(760, -58)
    .stroke({ width: 40, color: DARK, cap: "round" })
    .moveTo(250, -52)
    .lineTo(760, -58)
    .stroke({ width: 28, color: HANDLE, cap: "round" })
    // Where the prongs meet
    .poly([
      150, -110, 232, -98, 292, -66, 292, -38, 232, -6, 150, 8, 132, -20, 132,
      -82,
    ])
    .fill(HANDLE)
    .stroke({ width: OUTLINE, color: DARK, join: "round" })
  for (let i = 0; i < PRONGS; i += 1) {
    const y = -i * APART
    graphics
      .poly([0, y - 3, 34, y - 11, 160, y - 11, 160, y + 11, 34, y + 11])
      .fill(DANGER)
      .stroke({ width: OUTLINE - 1, color: DARK, join: "round" })
  }
  graphics
    .rect(140, -106, 20, 110)
    .fill(HANDLE)
    .moveTo(270, -60)
    .lineTo(690, -66)
    .stroke({ width: 7, color: 0xffffff, alpha: 0.55, cap: "round" })
  // Four fingers around it, with nails
  for (let i = 0; i < 4; i += 1) {
    const x = 625 + i * 38
    graphics
      .roundRect(x, -112, 35, 104, 17)
      .fill(0x7d7393)
      .stroke({ width: OUTLINE, color: DARK })
      .poly([x + 7, -18, x + 28, -18, x + 17, 8])
      .fill(DANGER)
      .stroke({ width: 3, color: DARK, join: "round" })
  }
  container.addChild(graphics)

  const met = MET_AT[index]
  const away = FIELD.width + 2 * MARGIN
  const aims = RUNNER_X + 560
  const reaches = RUNNER_X + 70
  const past = RUNNER_X - 175

  return {
    container,
    draw({ beat, palette, state }) {
      const caught = hitAt(state, index)
      const comes = smooth(ramp(beat, cue.at - 3.9, cue.at - 3))
      // It draws back a little first.
      const back = 90 * smooth(ramp(beat, cue.at - 1.3, cue.at - 0.7))
      const stabs = ramp(beat, cue.at - 0.45, met + 0.1) ** 1.6
      const goes = ramp(beat, met + 0.1, met + 0.35)
      const leaves = smooth(ramp(beat, cue.until - 0.1, cue.until + 1.1))
      let x = mix(mix(away, aims, comes) + back, reaches, stabs)
      if (caught === null) x = mix(x, past, goes)
      container.x = mix(x, away + 300, leaves)
      const isAiming = beat < cue.at - 0.4
      const carried = caught === null ? 0 : 60 * ramp(beat, caught, cue.until)
      container.y =
        GROUND -
        LOW -
        (isAiming ? 7 * Math.sin(beat * Math.PI * 2) : 0) -
        5 * pulse(beat) -
        carried -
        160 * leaves
      graphics.tint = mixColors(0xffffff, palette.rim, 0.25)
    },
  }
}
