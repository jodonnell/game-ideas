import { Container, Graphics } from "pixi.js"
import type { Cue } from "../sim/course"
import { DARK, hitAt, type Obstacle, OUTLINE } from "./obstacle"
import { glanceAt } from "./glance"
import { mixColors } from "./palette"
import { BEAT_WIDTH, DANGER, GROUND, MET_AT } from "./place"
import { clamp, mix, pulse, ramp, smooth } from "./shapes"

/** A guard who lies across the way, fast asleep. Better not to wake him. */
export const createSleeper = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const graphics = new Graphics()
  container.addChild(graphics)

  const from = (MET_AT[index] + 0.2) * BEAT_WIDTH
  const to = (Math.min(cue.until, cue.at + 2.4) - 0.3) * BEAT_WIDTH
  const middle = (from + to) / 2
  /** All of him is drawn 300 wide, and then made to fit. */
  const size = (to - from) / 300

  const line = { width: OUTLINE, color: DARK, join: "round" } as const

  return {
    container,
    draw({ beat, camera, palette, state }) {
      container.position.set(middle - camera, GROUND + 4)
      container.scale.set(1.18 * Math.max(size, 0.92))
      const landed = hitAt(state, index)
      const bounce =
        landed === null || beat < landed
          ? 0
          : Math.exp(-1.6 * (beat - landed)) *
            Math.cos((beat - landed) * Math.PI * 3)
      // He wakes when somebody lands on him, or lifts one eyelid too late.
      const awake =
        landed === null
          ? // Seen, he is fast asleep again.
            glanceAt(beat) > 0
            ? 0
            : 0.55 * ramp(beat, cue.until + 0.1, cue.until + 0.4)
          : ramp(beat, landed, landed + 0.1)
      const snore = 0.5 - 0.5 * Math.cos(beat * Math.PI)
      const skin = mixColors(palette.near, palette.foe, 0.72)
      const shade = mixColors(palette.near, palette.foe, 0.52)
      const cloth = mixColors(0xa85070, palette.near, 0.25)
      const belly = 74 + 9 * snore * (1 - awake) - 34 * bounce

      graphics.clear()
      // The arm behind him, with a club he hugs like a doll
      graphics
        .moveTo(58, -52)
        .lineTo(20, -belly - 8)
        .stroke({ width: 32, color: DARK, cap: "round" })
        .moveTo(58, -52)
        .lineTo(20, -belly - 8)
        .stroke({ width: 22, color: shade, cap: "round" })
      // Two large soles, toes up
      for (const [x, tall] of [
        [-112, 78],
        [-140, 66],
      ]) {
        const wiggle = 4 * Math.sin(beat * Math.PI + x)
        graphics
          .moveTo(x + 40, -18)
          .lineTo(x + 8, -18)
          .stroke({ width: 34, color: DARK, cap: "round" })
          .moveTo(x + 40, -18)
          .lineTo(x + 8, -18)
          .stroke({ width: 24, color: shade, cap: "round" })
          .roundRect(x - 14, -tall, 30, tall, 14)
          .fill(skin)
          .stroke(line)
        for (let toe = 0; toe < 3; toe += 1) {
          const up = -tall - 2 + toe * 12
          graphics
            .ellipse(
              x - 14 - toe * 1.5,
              up + wiggle * (toe === 0 ? 1 : 0),
              9,
              8,
            )
            .fill(skin)
            .stroke({ width: 4, color: DARK })
            .poly([x - 18, up - 5, x - 32, up - 3, x - 19, up + 3])
            .fill(DANGER)
            .stroke({ width: 2.5, color: DARK, join: "round" })
        }
      }
      // The belly goes up and down under a shirt that is too short.
      graphics
        .moveTo(-96, 0)
        .bezierCurveTo(-104, -belly * 1.28, 74, -belly * 1.42, 86, 0)
        .closePath()
        .fill(skin)
        .stroke(line)
        .moveTo(-6, -belly * 0.99)
        .bezierCurveTo(38, -belly * 1.06, 78, -belly * 0.8, 86, 0)
        .lineTo(20, 0)
        .closePath()
        .fill(cloth)
        .stroke({ width: 4, color: DARK, join: "round" })
        .ellipse(-34, -belly * 0.78, 6, 4)
        .fill(DARK)

      // His head lies back, and the mouth hangs open.
      const lift = 26 * smooth(clamp(awake)) + 16 * Math.abs(bounce)
      const head = { x: 116, y: -42 - lift }
      const jaw = mix(6 + 16 * snore, 4, awake)
      graphics
        .poly([
          head.x + 26,
          head.y - 10,
          head.x + 66,
          head.y + 4 - 8 * bounce,
          head.x + 28,
          head.y + 20,
        ])
        .fill(skin)
        .stroke(line)
        .ellipse(head.x, head.y, 44, 38)
        .fill(skin)
        .stroke(line)
        .ellipse(head.x - 20, head.y - 26, 15, jaw)
        .fill(DARK)
      if (jaw > 8) {
        graphics
          .poly([
            head.x - 32,
            head.y - 24,
            head.x - 24,
            head.y - 22,
            head.x - 29,
            head.y - 37 - snore * 4,
          ])
          .fill(DANGER)
          .stroke({ width: 2.5, color: DARK, join: "round" })
      }
      graphics
        .ellipse(head.x + 4, head.y - 38, 15, 13)
        .fill(shade)
        .stroke({ width: 5, color: DARK })
      for (const x of [22, 34]) {
        const eye = { x: head.x + x - 4, y: head.y - 19 + (x - 22) * 0.9 }
        if (awake > 0.05) {
          graphics
            .circle(eye.x, eye.y, 10 * Math.min(1, awake * 1.4))
            .fill(palette.glow)
            .stroke({ width: 3, color: DARK })
            .circle(eye.x - 4 * awake, eye.y - 1, 3.6)
            .fill(DARK)
        } else {
          graphics
            .moveTo(eye.x - 8, eye.y - 3)
            .quadraticCurveTo(eye.x + 2, eye.y + 7, eye.x + 9, eye.y + 1)
            .stroke({ width: 4, color: DARK, cap: "round" })
        }
      }
      // A bubble at his nose, as large as he breathes out. It bursts.
      if (awake === 0) {
        const large = 5 + 24 * (1 - snore)
        graphics
          .circle(head.x + 6, head.y - 46 - large, large)
          .fill({ color: 0xffffff, alpha: 0.16 })
          .stroke({ width: 3, color: palette.rim, alpha: 0.9 })
          .ellipse(
            head.x + 6 - large * 0.35,
            head.y - 46 - large * 1.35,
            large * 0.2,
            large * 0.14,
          )
          .fill({ color: 0xffffff, alpha: 0.8 })
      }
      // The arm in front lies over his belly.
      const hand = { x: -22, y: -belly * 0.62 - 4 * pulse(beat / 2) }
      for (const [width, color] of [
        [32, DARK],
        [22, skin],
      ]) {
        graphics
          .moveTo(74, -34)
          .quadraticCurveTo(48, -10, hand.x, hand.y)
          .stroke({ width, color, cap: "round" })
      }
    },
  }
}
