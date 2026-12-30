import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import type { Cue } from "../sim/course"
import { DARK, hitAt, type Obstacle, OUTLINE } from "./obstacle"
import { mixColors } from "./palette"
import { BEAT_WIDTH, DANGER, GROUND, MET_AT, RUNNER_X } from "./place"
import { clamp, mix, overshoot, ramp, scatter, smooth } from "./shapes"

/** A hand comes out of the ground, and would like to have something. */
export const createHand = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const graphics = new Graphics()
  container.addChild(graphics)
  const home = (cue.at + 1.05) * BEAT_WIDTH
  const met = MET_AT[index]

  /** From its root on: how far out each finger stands, and how long it is. */
  const fingers = [
    { x: -44, lean: -0.5, long: 62 },
    { x: -18, lean: -0.17, long: 78 },
    { x: 11, lean: 0.12, long: 80 },
    { x: 38, lean: 0.42, long: 66 },
  ]
  const from = (at: Vector, length: number, angle: number): Vector => ({
    x: at.x + Math.sin(angle) * length,
    y: at.y - Math.cos(angle) * length,
  })

  return {
    container,
    draw({ beat, camera, palette, state }) {
      const caught = hitAt(state, index)
      const comes = overshoot(ramp(beat, cue.at - 3.4, cue.at - 2.9))
      const leaves = smooth(ramp(beat, cue.until + 1.1, cue.until + 1.7))
      const lets = cue.until - 0.55
      const holds = caught !== null && beat < lets
      const nearer = caught === null ? 0 : ramp(beat, caught, caught + 0.12)
      const x = home - camera
      container.x = holds ? mix(x, RUNNER_X + 6, smooth(nearer)) : x
      if (caught !== null && beat >= lets) {
        // It goes on from where it let them go.
        container.x = RUNNER_X + 6 - (beat - lets) * BEAT_WIDTH
      }
      // It snaps at the runner's feet, gets nothing, and shakes its fist.
      const snaps = ramp(beat, cue.until - 0.75, cue.until - 0.6)
      const grips = holds ? nearer : caught === null ? snaps : 0
      const isCross = caught === null && beat > cue.until - 0.3
      const wave = holds
        ? 0.5 * Math.sin((beat - met) * Math.PI * 4)
        : isCross
          ? 0.32 * Math.sin(beat * Math.PI * 4)
          : 0.08 * Math.sin(beat * Math.PI)
      const high = holds ? 90 * smooth(ramp(beat, met, met + 0.4)) : 0
      const up = (comes - leaves) * 96 + high
      container.y = GROUND + 6
      const skin = mixColors(palette.near, palette.foe, 0.66)
      const shade = mixColors(palette.near, palette.foe, 0.5)

      graphics.clear()
      if (up < 1) return
      const wrist = { x: 0, y: -up * 0.45 }
      const palm = from(wrist, up * 0.5 - 12, wave)
      const turned = (each: number) => each * Math.cos(wave)

      const limb = (
        points: readonly Vector[],
        width: number,
        color: number,
      ) => {
        points.forEach((point, i) =>
          i === 0
            ? graphics.moveTo(point.x, point.y)
            : graphics.lineTo(point.x, point.y),
        )
        graphics.stroke({ width, color, cap: "round", join: "round" })
      }
      const draw = (
        points: readonly Vector[],
        width: number,
        color: number,
      ) => {
        limb(points, width + 2 * OUTLINE, DARK)
        limb(points, width, color)
      }
      draw([{ x: 0, y: -16 }, wrist, palm], 46, shade)

      const nail = (tip: Vector, angle: number) => {
        const point = from(tip, 36, angle)
        const left = from(tip, 11, angle - 1.5)
        const right = from(tip, 11, angle + 1.5)
        graphics
          .poly([left.x, left.y, point.x, point.y, right.x, right.y])
          .fill(DANGER)
          .stroke({ width: 3.5, color: DARK, join: "round" })
      }
      const root = { x: palm.x, y: palm.y - 14 }
      const drawFinger = (i: number) => {
        const { x: out, lean, long } = fingers[i]
        const drum = 0.14 * Math.sin(beat * Math.PI * 2 - i * 0.9) * (1 - grips)
        const base = {
          x: root.x + turned(out),
          y: root.y - 14 + Math.abs(out) * 0.16,
        }
        const first = lean + wave + drum
        const knuckle = from(base, long * 0.5, first * (1 - 0.6 * grips))
        const second = first * 0.5 - mix(0.35, 2.7, grips) * (i < 3 ? 1 : 0.8)
        const tip = from(knuckle, long * mix(0.55, 0.4, grips), second)
        nail(tip, second)
        draw([base, knuckle, tip], 21, skin)
      }
      for (let i = 0; i < fingers.length; i += 1) drawFinger(i)
      graphics
        .ellipse(root.x, root.y + 6, 54, 40)
        .fill(skin)
        .stroke({ width: OUTLINE, color: DARK })
      // Lines in the palm: they look very much like a face.
      const cross = clamp(grips + (isCross ? 1 : 0))
      for (const side of [-1, 1]) {
        const eye = { x: root.x + side * 17, y: root.y - 2 }
        graphics
          .ellipse(eye.x, eye.y, 10, 10 - 4 * cross)
          .fill(palette.glow)
          .circle(eye.x + clamp((RUNNER_X - container.x) / 40, -4, 4), eye.y, 4)
          .fill(DARK)
          .moveTo(eye.x - 13, eye.y - 13 - side * -5)
          .lineTo(eye.x + 13, eye.y - 13 + side * -5)
          .stroke({ width: 5, color: DARK, cap: "round" })
      }
      graphics
        .moveTo(root.x - 14, root.y + 24)
        .quadraticCurveTo(root.x, root.y + 16, root.x + 14, root.y + 24)
        .stroke({ width: 5, color: DARK, cap: "round" })
      // The thumb
      const thumb = { x: root.x - turned(44), y: root.y + 16 }
      const bend = from(thumb, 30, mix(-1.25, -0.2, grips) + wave)
      const tip = from(bend, 26, mix(-0.5, 1.3, grips) + wave)
      nail(tip, mix(-0.5, 1.3, grips) + wave)
      draw([thumb, bend, tip], 21, skin)

      // What it broke on its way up
      for (let i = 0; i < 7; i += 1) {
        const clod = (i - 3) * 19 + 8 * scatter(index, i)
        const tall = 26 + 18 * scatter(index, i + 9)
        graphics
          .poly([
            clod - 17,
            10,
            clod - 5,
            -tall,
            clod + 9,
            -tall * 0.8,
            clod + 17,
            10,
          ])
          .fill(i % 2 === 0 ? skin : shade)
          .stroke({ width: 4, color: DARK, join: "round" })
      }
    },
  }
}
