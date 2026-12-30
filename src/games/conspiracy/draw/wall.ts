import { Container, Graphics } from "pixi.js"
import type { Cue } from "../sim/course"
import { answeredAt, DARK, hitAt, type Obstacle, OUTLINE } from "./obstacle"
import { foeColor, mixColors } from "./palette"
import {
  BEAT_WIDTH,
  CHEST,
  DANGER,
  GROUND,
  REACH,
  RUNNER_SIZE,
  WEAK,
} from "./place"
import {
  clamp,
  cut,
  mix,
  overshoot,
  pulse,
  ramp,
  scatter,
  taper,
} from "./shapes"

const WIDTH = 124
const ROWS = 5
const COLUMNS = 2
const BLOCK = { wide: WIDTH / COLUMNS, high: 70 }
const TALL = ROWS * BLOCK.high

/**
 * A wall that stands up in the way, with its arms crossed. It is too high to be
 * jumped and too low to be slid under, but it isn't built very well.
 */
export const createWall = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const blocks = Array.from({ length: ROWS * COLUMNS }, (_, i) => {
    const row = Math.floor(i / COLUMNS)
    const column = i % COLUMNS
    const block = new Graphics()
      .poly(
        cut(
          [
            { x: -BLOCK.wide / 2, y: -BLOCK.high / 2 },
            { x: BLOCK.wide / 2, y: -BLOCK.high / 2 },
            { x: BLOCK.wide / 2, y: BLOCK.high / 2 },
            { x: -BLOCK.wide / 2, y: BLOCK.high / 2 },
            { x: -BLOCK.wide / 2, y: -BLOCK.high / 2 },
          ],
          5,
          index * 11 + i,
          30,
        ),
      )
      .fill(0xffffff)
      .stroke({ width: OUTLINE - 1, color: DARK, join: "round" })
    return {
      block,
      x: (column + 0.5) * BLOCK.wide,
      y: -(row + 0.5) * BLOCK.high,
      row,
      shade: scatter(index, i) * 0.16,
    }
  })
  const face = new Graphics()
  // It is cracked right where the spoon comes, and light shines through.
  const cracks = new Graphics()
  const lines = [
    [18, 0, 46, -16, 60, -50, 92, -66, 100, -96],
    [18, 0, 52, 8, 78, -8, 116, 2],
    [18, 0, 34, 30, 66, 44, 74, 84],
    [18, 0, 10, -34, 22, -58],
    [18, 0, 8, 30, 14, 58],
  ]
  for (const line of lines) cracks.poly(taper(line, 24))
  cracks.fill(DARK)
  for (const line of lines) cracks.poly(taper(line, 14))
  cracks.fill(WEAK)
  const hole = new Graphics()
  /** Hides what of it is still in the ground, or again. */
  const above = new Graphics().rect(-300, -900, 700, 900).fill(0xffffff)
  container.addChild(
    ...blocks.map(({ block }) => block),
    cracks,
    hole,
    face,
    above,
  )

  const place = cue.at * BEAT_WIDTH + REACH + 8
  /** When the runner is where it stands. */
  const passed = place / BEAT_WIDTH
  // What stands high falls with the later notes of the strike.
  const later = [0, 0.5, 0.5]
  const fallsAt = (row: number, hit: number) =>
    row < 3 ? hit : Math.max(hit, cue.at + later[row - 2])

  return {
    container,
    draw({ beat, camera, palette, state }) {
      const struck = answeredAt(state, index)
      // On the way back, it stands there as it did before.
      const met = hitAt(state, index)
      const missed = met !== null && beat >= met ? met : null
      const comes = overshoot(ramp(beat, cue.at - 3.2, cue.at - 2.75))
      // Once it is in pieces, those stay where they are.
      const sinks = struck === null ? ramp(beat, passed + 1, passed + 2.2) : 0
      container.x = place - camera
      container.y = GROUND + 6 + (TALL + 20) * (1 - comes) * 1 + TALL * sinks
      const isWhole = struck === null
      const isRising = isWhole && (comes < 1 || sinks > 0)
      above.visible = isRising
      above.y = GROUND + 2 - container.y
      container.mask = isRising ? above : null
      cracks.visible = isWhole && missed === null
      cracks.position.set(0, CHEST - GROUND + 3 * pulse(beat))
      const stone = foeColor(palette, "middle", 0.52)
      for (const { block, x, y, row, shade } of blocks) {
        block.tint = mixColors(stone, palette.near, shade)
        const age = struck === null ? -1 : beat - fallsAt(row, struck)
        if (age <= 0) {
          block.position.set(x, y + 3 * pulse(beat))
          block.rotation = 0
          block.alpha = 1
          continue
        }
        const salt = scatter(index, row * 7 + x)
        block.position.set(
          x + (170 + 260 * salt) * age,
          // It comes to lie on the floor, and isn't seen to go through it.
          Math.min(
            y - (260 + 200 * salt) * age + 720 * age ** 2,
            -BLOCK.high / 2 - 4,
          ),
        )
        block.rotation = (salt - 0.3) * 9 * age
        block.alpha = clamp(2.4 - 1.6 * age)
      }

      face.clear()
      const hasFace = struck === null || beat < fallsAt(3, struck)
      if (hasFace) {
        const isShocked = !isWhole || missed !== null
        const y = -TALL * 0.83
        for (const side of [-1, 1]) {
          const eye = WIDTH / 2 + side * 27
          face
            .ellipse(eye, y, 17, isShocked ? 18 : 12)
            .fill(palette.glow)
            .stroke({ width: 4, color: DARK })
            .circle(eye - (isShocked ? 0 : 8), y + 2, 5)
            .fill(DARK)
          const slant = isShocked ? -5 : 8
          face
            .moveTo(eye - 21, y - 20 - side * -slant)
            .lineTo(eye + 21, y - 20 + side * -slant)
            .stroke({ width: 10, color: DARK, cap: "round" })
        }
        face
          .roundRect(WIDTH / 2 - 33, y + 34, 66, isShocked ? 26 : 13, 6)
          .fill(DARK)
        for (let tooth = 0; tooth < 4; tooth += 1) {
          face.rect(WIDTH / 2 - 27 + tooth * 14.5, y + 36, 11, 9)
        }
        face.fill(DANGER)
        face.y = 3 * pulse(beat)
      }

      // Whoever doesn't strike it goes through it all the same.
      hole.clear()
      const through =
        missed === null ? 0 : ramp(beat, passed - 0.05, passed + 0.05)
      if (through > 0) {
        const s = RUNNER_SIZE
        const x = WIDTH / 2 - 6
        const wide = mix(0.4, 1, through)
        const at = (right: number, down: number): [number, number] => [
          x + right * s * wide,
          down * s,
        ]
        // A dark edge, and the hall behind it
        for (const [edge, color] of [
          [5, DARK],
          [0, mixColors(palette.far, palette.low, 0.35)],
        ]) {
          hole
            .moveTo(...at(0, -70))
            .lineTo(...at(-2, -40))
            .stroke({ width: 34 * s * wide + 2 * edge, color, cap: "round" })
            .moveTo(...at(-4, -36))
            .lineTo(...at(-18, -6))
            .moveTo(...at(4, -36))
            .lineTo(...at(20, -10))
            .moveTo(...at(0, -66))
            .lineTo(...at(-28, -84))
            .moveTo(...at(0, -66))
            .lineTo(...at(30, -78))
            .stroke({ width: 13 * s * wide + 2 * edge, color, cap: "round" })
            .circle(...at(4, -96), 17 * s * wide + edge)
            .poly([...at(-16, -102), ...at(-14, -142), ...at(20, -106)])
            .fill(color)
            .stroke({ width: 2 * edge, color, join: "round" })
        }
      }
    },
  }
}
