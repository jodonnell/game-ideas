import { ATTACKS } from "../sim/attacks"
import type { Fighter } from "../sim/fighter"
import type { Pen } from "./pen"
import { STAND, type Mood, type Pose } from "./pose"

const GOO = "#7bdc4a"
const GOO_LIGHT = "#c9ff8a"
const GOO_DARK = "#4aa335"

/** Only how it is stretched, how it leans and how it turns over say anything. */
export const slimePose = (slime: Fighter, mood: Mood): Pose => {
  const { clock, walked, hasWon } = mood
  const { act, since, vx, facing, rise } = slime
  const wobble = Math.sin(clock * 0.1 + slime.id) * 0.04
  if (act === "lunge") {
    const { windUp, active } = ATTACKS.lunge
    if (since < windUp) {
      const share = Math.min(1, Math.max(0, since / (windUp * 0.7)))
      const tremble = share === 1 ? Math.sin(since * 2.6) * 0.04 : 0
      return {
        ...STAND,
        stretch: 1 - 0.42 * share + tremble,
        lean: -0.3 * share,
      }
    }
    if (since < windUp + active) {
      return { ...STAND, stretch: 0.8, lean: 0.55, roll: -rise * 0.03 }
    }
    // Spent, it runs all over the floor.
    const back = Math.min(1, (since - windUp - active) / ATTACKS.lunge.recover)
    return { ...STAND, stretch: 0.6 + 0.4 * back + wobble, lean: 0 }
  }
  if (act === "stunned") {
    const shake = Math.sin(since * 0.7) * 0.1
    return { ...STAND, stretch: 0.84 + shake, lean: -0.35 + shake }
  }
  if (act === "held") {
    return { ...STAND, stretch: 0.8 + Math.sin(since * 0.8) * 0.12, lean: 0 }
  }
  if (act === "flung") {
    return { ...STAND, stretch: 1.12, roll: -vx * facing * since * 0.018 }
  }
  if (act === "down") {
    return {
      ...STAND,
      stretch: slime.health > 0 ? 0.4 + Math.min(0.5, since * 0.015) : 0.22,
      lean: 0,
    }
  }
  if (hasWon) {
    const jump = Math.abs(Math.sin(clock * 0.13 + slime.id))
    return { ...STAND, stretch: 0.8 + jump * 0.45, lean: 0 }
  }
  const hop = Math.abs(vx) > 0.4 ? Math.sin(walked * 0.09) : 0
  return {
    ...STAND,
    stretch: 1 + wobble + hop * 0.14,
    lean: (vx * facing) / 14,
  }
}

const AROUND = 22

export const drawSlime = (pen: Pen, pose: Pose, slime: Fighter): void => {
  const { act, since, health } = slime
  const { stretch, lean } = pose
  const tall = 58 * stretch
  const half = 40 / Math.sqrt(stretch)
  // A drop with a flat foot, that leans more the higher up it is
  const at = (across: number, up: number): readonly [number, number] => [
    across * half + lean * up * up * 34,
    up * tall,
  ]
  const outline = Array.from({ length: AROUND + 1 }, (_, i) => {
    const angle = (i / AROUND) * Math.PI
    const across = Math.cos(angle)
    const up = Math.sin(angle)
    return at(across * (1 - 0.12 * up), up)
  })
  pen.shape(outline, GOO)
  pen.mark([at(-0.8, 0.1), at(0, 0.05), at(0.8, 0.1)], 6, GOO_DARK)
  pen.mark([at(-0.55, 0.62), at(-0.36, 0.82)], 7, GOO_LIGHT)

  const isLying = act === "down" && health === 0
  const isHurt = isLying || ["stunned", "flung", "held"].includes(act)
  const isWinding = act === "lunge" && since < ATTACKS.lunge.windUp
  const isLeaping = act === "lunge" && !isWinding
  for (const eye of [0.12, 0.56]) {
    const [x, y] = at(eye, isWinding ? 0.5 : 0.56)
    if (isHurt && !isLying) {
      // Squeezed shut, at each other
      const inwards = eye < 0.3 ? 1 : -1
      pen.mark(
        [
          [x - 6 * inwards, y + 6],
          [x + 5 * inwards, y],
          [x - 6 * inwards, y - 6],
        ],
        4,
        "#15121f",
      )
      continue
    }
    if (isLying) {
      pen.mark(
        [
          [x - 5, y - 5],
          [x + 5, y + 5],
        ],
        3.5,
        "#15121f",
      )
      pen.mark(
        [
          [x - 5, y + 5],
          [x + 5, y - 5],
        ],
        3.5,
        "#15121f",
      )
      continue
    }
    pen.dot(x, y, 8, "#ffffff")
    pen.dot(x + 3, y, 4.4, "#15121f")
    if (act === "lunge") {
      const inner = eye < 0.3 ? 9 : 4
      const outer = eye < 0.3 ? 4 : 9
      pen.mark(
        [
          [x - 8, y + inner + 3],
          [x + 8, y + outer - 1],
        ],
        4,
        "#15121f",
      )
    }
  }
  const [mouthX, mouthY] = at(0.4, 0.24)
  if (isLeaping) {
    pen.dot(mouthX, mouthY, 9, "#15121f")
    pen.dot(mouthX + 1, mouthY - 3, 5, "#ff7a8a")
  } else {
    pen.mark(
      [
        [mouthX - 9, mouthY + (isHurt ? -2 : 2)],
        [mouthX, mouthY + (isHurt ? 2 : -2)],
        [mouthX + 9, mouthY + (isHurt ? -2 : 2)],
      ],
      3.5,
      "#15121f",
    )
  }
}
