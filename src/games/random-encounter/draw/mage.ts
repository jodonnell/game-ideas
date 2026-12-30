import { ATTACKS, SHOT } from "../sim/attacks"
import type { Fighter } from "../sim/fighter"
import type { Pen } from "./pen"
import { drawLimb, STAND, type Mood, type Pose } from "./pose"

const ROBE = "#8a4fd6"
const ROBE_DARK = "#5f3399"
const TRIM = "#ffcf5c"
const WOOD = "#8a5a3c"
const GLOW = "#ff6fd0"
const EYES = "#ffe45c"

/** The hand has the staff, and the one behind waves. The feet are the hem. */
const READY: Pose = {
  ...STAND,
  hipY: 6,
  lean: 0.06,
  handX: 30,
  handY: 52,
  handBackX: -16,
  handBackY: 44,
  footX: 26,
  footBackX: -26,
  tool: 1.5,
}

export const magePose = (mage: Fighter, mood: Mood): Pose => {
  const { clock, hasWon } = mood
  const { act, since, vx, facing } = mage
  const float = Math.sin(clock * 0.06) * 4
  const hover = { ...READY, hipY: 8 + float }
  if (act === "cast") {
    const { windUp } = ATTACKS.cast
    if (since < windUp) {
      const share = Math.min(1, since / (windUp * 0.5))
      const tremble = Math.sin(since * 2) * share * 1.5
      return {
        ...hover,
        hipY: 8 + float + 8 * share,
        lean: -0.28 * share,
        handX: 30 + tremble,
        handY: 52 + 34 * share,
        handBackX: -16 - 22 * share,
        handBackY: 44 + 44 * share,
        tool: 1.5 + 0.2 * share,
        stretch: 1 + 0.08 * share,
      }
    }
    // The staff pushes the shot out: its end stays with it until the arm is straight
    const out = Math.min(56, -13 + (since - windUp) * SHOT.speed)
    return {
      ...hover,
      hipX: 8,
      lean: 0.42,
      handX: out,
      handY: 40,
      handBackX: -34,
      handBackY: 48,
      tool: 0.5,
      stretch: 0.95,
    }
  }
  if (act === "stunned") {
    return {
      ...hover,
      hipX: -6,
      lean: -0.5,
      handX: 38,
      handY: 76,
      handBackX: 6,
      handBackY: 84,
      tool: 2,
    }
  }
  if (act === "held") {
    return { ...READY, roll: 1.55, handX: 40, handBackX: 36, tool: 0.7 }
  }
  if (act === "flung" || act === "down") {
    const isBackwards = vx * facing <= 0 ? 1 : -1
    const isRising = act === "down" && mage.health > 0 && since > 14
    if (isRising) return { ...READY, hipY: 0, lean: 0.6, stretch: 0.8 }
    return {
      ...READY,
      handX: 40,
      handY: 76,
      handBackX: -30,
      handBackY: 70,
      roll:
        act === "down" ? 1.5 : isBackwards * Math.min(1.5, 0.6 + since * 0.1),
    }
  }
  if (hasWon) {
    // Laughs, so that the whole robe shakes
    const laugh = Math.sin(clock * 0.45) * 3
    return {
      ...hover,
      hipY: 10 + laugh,
      lean: -0.24,
      handY: 74 + laugh,
      handBackX: -30,
      handBackY: 70 + laugh,
    }
  }
  return { ...hover, lean: 0.06 + vx * facing * 0.1 }
}

export const drawMage = (
  pen: Pen,
  pose: Pose,
  mage: Fighter,
  clock: number,
): void => {
  const { hipX: x, hipY: y, lean } = pose
  const top = { x: x + Math.sin(lean) * 58, y: y + Math.cos(lean) * 58 }
  const sway = Math.sin(clock * 0.1) * 3 - mage.vx * mage.facing * 3

  drawLimb(pen, {
    from: { x: top.x - 6, y: top.y - 6 },
    to: { x: pose.handBackX, y: pose.handBackY },
    half: 24,
    bend: -1,
    width: 13,
    color: ROBE_DARK,
  })
  pen.ball(pose.handBackX, pose.handBackY, 7, "#2b2140")

  pen.shape(
    [
      [top.x - 13, top.y],
      [top.x + 13, top.y],
      [x + 19, y + 24],
      [x + 28 + sway, y],
      [x + 14 + sway, y + 6],
      [x + sway, y - 2],
      [x - 14 + sway, y + 6],
      [x - 30 + sway, y],
      [x - 20, y + 24],
    ],
    ROBE,
  )
  pen.mark(
    [
      [top.x + 2, top.y - 12],
      [x + 4, y + 14],
    ],
    5,
    TRIM,
  )

  // Nothing is seen under the hat but two eyes.
  const head = { x: top.x + Math.sin(lean) * 12, y: top.y + 11 }
  pen.ball(head.x, head.y, 16, "#2b2140")
  const isHurt = ["stunned", "flung", "down", "held"].includes(mage.act)
  for (const eye of [2, 11]) {
    if (isHurt) {
      pen.mark(
        [
          [head.x + eye - 2, head.y - 2],
          [head.x + eye + 2, head.y + 3],
        ],
        2.5,
        EYES,
      )
    } else pen.dot(head.x + eye, head.y, 3.4, EYES)
  }
  const tip = Math.sin(clock * 0.06 + 1) * 4 - mage.vx * mage.facing * 3
  pen.shape(
    [
      [head.x - 34, head.y + 5],
      [head.x + 34, head.y + 9],
      [head.x + 15, head.y + 17],
      [head.x + 2, head.y + 42],
      [head.x - 22 + tip, head.y + 54],
      [head.x - 13, head.y + 34],
      [head.x - 17, head.y + 14],
    ],
    ROBE_DARK,
  )
  pen.mark(
    [
      [head.x - 14, head.y + 17],
      [head.x + 14, head.y + 19],
    ],
    5,
    TRIM,
  )

  const along = { x: Math.cos(pose.tool), y: Math.sin(pose.tool) }
  const end = {
    x: pose.handX + along.x * 42,
    y: pose.handY + along.y * 42,
  }
  pen.bar(
    [
      [pose.handX - along.x * 44, pose.handY - along.y * 44],
      [end.x, end.y],
    ],
    6,
    WOOD,
  )
  const { windUp } = ATTACKS.cast
  const isCasting = mage.act === "cast" && mage.since < windUp
  const charge = isCasting ? mage.since / windUp : 0
  if (charge > 0) {
    const pulse = Math.sin(mage.since * 0.9) * 2
    pen.dot(end.x, end.y, 12 + charge * 14 + pulse, "#ff6fd055")
  }
  pen.ball(end.x, end.y, 7 + charge * 9, charge > 0.75 ? "#ffffff" : GLOW)
  drawLimb(pen, {
    from: { x: top.x + 6, y: top.y - 8 },
    to: { x: pose.handX, y: pose.handY },
    half: 24,
    bend: -1,
    width: 13,
    color: ROBE,
  })
  pen.ball(pose.handX, pose.handY, 7, "#2b2140")
}
