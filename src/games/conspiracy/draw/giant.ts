import { Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import { DARK, OUTLINE } from "./obstacle"
import { foeColor, type paletteAt } from "./palette"
import { DANGER } from "./place"

/** The colours of whoever is large enough to have such a hand. */
export const giantSkin = (palette: ReturnType<typeof paletteAt>) => ({
  skin: foeColor(palette, "middle", 0.52),
  shade: foeColor(palette, "middle", 0.36),
})

type Joint = Vector & Readonly<{ wide: number }>

const HAIRS = [
  [16, -262],
  [46, -286],
  [76, -262],
  [106, -288],
  [134, -264],
  [84, -420],
  [122, -448],
  [92, -486],
  [140, -512],
]

/** How large it is drawn: more than its fingers should be in the picture. */
const HAND_SIZE = 0.72

/** A hand as large as a house, that takes things with two fingers. */
export const createGiantHand = () => {
  const hand = new Graphics()
  hand.scale.set(HAND_SIZE)

  /** The hand, with what it holds at 0, 0. */
  const draw = (
    skin: number,
    shade: number,
    /** How far apart thumb and finger are. */
    gap: number,
    /** How far the finger is out, for a flick. */
    flick: number,
  ) => {
    hand.clear()
    /** Limbs in one colour, with one line around all of them together */
    const limbs = (all: readonly (readonly Joint[])[], color: number) => {
      for (const [extra, each] of [
        [OUTLINE, DARK],
        [0, color],
      ]) {
        for (const joints of all) {
          joints.forEach((to, i) => {
            hand.circle(to.x, to.y, to.wide + extra)
            if (i === 0) return
            const from = joints[i - 1]
            const long = Math.hypot(to.x - from.x, to.y - from.y)
            const [x, y] = [(from.y - to.y) / long, (to.x - from.x) / long]
            const [a, b] = [from.wide + extra, to.wide + extra]
            hand.poly([
              from.x + x * a,
              from.y + y * a,
              to.x + x * b,
              to.y + y * b,
              to.x - x * b,
              to.y - y * b,
              from.x - x * a,
              from.y - y * a,
            ])
          })
        }
        hand.fill(each)
      }
    }
    const nail = (tip: Vector, side: number) =>
      hand
        .poly([
          tip.x - 22 * side,
          tip.y + 8,
          tip.x + 16 * side,
          tip.y + 54,
          tip.x + 22 * side,
          tip.y + 4,
        ])
        .fill(DANGER)
        .stroke({ width: 5, color: DARK, join: "round" })
    const line = (points: readonly number[]) =>
      hand
        .moveTo(points[0], points[1])
        .quadraticCurveTo(points[2], points[3], points[4], points[5])

    // Fingers that aren't needed are held up, as with a cup of tea.
    for (const [x, y, long] of [
      [178, -232, 1.1],
      [158, -196, 1],
      [134, -166, 0.9],
    ]) {
      const tip = { x: x + 122 * long, y: y - 74 * long }
      hand
        .poly([
          tip.x - 16,
          tip.y - 12,
          tip.x + 16,
          tip.y - 62,
          tip.x + 20,
          tip.y - 4,
        ])
        .fill(DANGER)
        .stroke({ width: 5, color: DARK, join: "round" })
      limbs(
        [
          [
            { x: x - 40, y: y - 20, wide: 34 },
            { x: x + 74 * long, y: y + 14, wide: 28 },
            { ...tip, wide: 21 },
          ],
        ],
        shade,
      )
    }
    const swing = 150 * flick
    const tip = { x: 28 + gap + swing, y: -30 - 60 * flick }
    const thumb = { x: -28 - gap, y: -28 }
    nail(tip, -1)
    nail(thumb, 1)
    limbs(
      [
        // An arm, and the back of the hand
        [
          { x: 74, y: -262, wide: 92 },
          { x: 96, y: -372, wide: 62 },
          { x: 190, y: -1000, wide: 120 },
        ],
        [
          { x: 20, y: -250, wide: 66 },
          { x: 122, y: -236, wide: 68 },
        ],
        [
          { x: 126, y: -218, wide: 44 },
          { x: 128 + gap + 0.6 * swing, y: -116, wide: 33 },
          { ...tip, wide: 23 },
        ],
        [
          { x: 6, y: -236, wide: 48 },
          { x: -84 - gap * 0.6, y: -134, wide: 36 },
          { ...thumb, wide: 25 },
        ],
      ],
      skin,
    )
    // Where it bends, and where the fingers begin
    line([28, -156, 56, -176, 84, -158])
    line([-78 - gap * 0.6, -166, -58 - gap * 0.6, -150, -62 - gap * 0.6, -124])
    line([
      122 + gap + 0.6 * swing,
      -148,
      104 + gap + 0.6 * swing,
      -132,
      108 + gap + 0.6 * swing,
      -106,
    ])
    line([48, -352, 96, -334, 146, -358])
    // Hair on it
    for (const [x, y] of HAIRS) {
      hand.moveTo(x, y).lineTo(x + 9, y + 26)
    }
    hand.stroke({ width: 5, color: DARK, cap: "round" })
  }

  return { graphics: hand, draw }
}
