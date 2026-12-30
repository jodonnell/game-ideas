import { ATTACKS } from "../sim/attacks"
import type { Fighter } from "../sim/fighter"
import type { Pen } from "./pen"
import {
  drawLimb,
  shoulderOf,
  STAND,
  stride,
  type Mood,
  type Pose,
} from "./pose"

const STEEL = "#9fb2cc"
const STEEL_DARK = "#6b7c9c"
const CLOTH = "#4f5b86"
const SHIELD = "#e0a83a"
const SHIELD_MARK = "#fff0c2"
const BLADE = "#eef4ff"
const PLUME = "#5b7bff"
const BACK = 40

/** The hand is on the shield, and the one behind has the sword. */
const READY: Pose = {
  ...STAND,
  hipY: 40,
  handX: 34,
  handY: 56,
  handBackX: -26,
  handBackY: 62,
  footX: 20,
  footBackX: -20,
  tool: 2,
}

export const knightPose = (knight: Fighter, mood: Mood): Pose => {
  const { clock, walked, hasWon } = mood
  const { act, since, vx, facing } = knight
  const breath = Math.sin(clock * 0.07 + knight.id)
  if (act === "swing") {
    const { windUp, active } = ATTACKS.swing
    if (since < windUp) {
      // Higher and higher, and trembling as it is about to come down
      const share = Math.min(1, since / (windUp * 0.6))
      const tremble = since > windUp * 0.6 ? Math.sin(since * 2.4) * 2 : 0
      return {
        ...READY,
        hipX: -10 * share,
        lean: -0.32 * share,
        handX: 26,
        handY: 50,
        handBackX: -26 + tremble,
        handBackY: 70 + 58 * share + tremble,
        tool: 2 + 0.35 * share,
        stretch: 1 + 0.06 * share,
      }
    }
    const isStuck = since >= windUp + active
    // A block throws the sword back.
    if (knight.isBlocked && since < windUp + active + 7) {
      return {
        ...READY,
        hipX: 6,
        lean: -0.1,
        handX: -14,
        handY: 44,
        handBackX: 22,
        handBackY: 92,
        footX: 42,
        footBackX: -32,
        tool: 1.1,
      }
    }
    if (knight.isBlocked) {
      return {
        ...READY,
        hipX: 8,
        hipY: 32,
        lean: 0.4,
        handX: -14,
        handY: 44,
        handBackX: 30,
        handBackY: 62,
        footX: 42,
        footBackX: -32,
        tool: -0.9,
      }
    }
    return {
      ...READY,
      hipX: 18,
      hipY: 30,
      lean: isStuck ? 0.62 + breath * 0.03 : 0.7,
      handX: -14,
      handY: 44,
      handBackX: 60,
      handBackY: isStuck ? 30 : 40,
      footX: 42,
      footBackX: -32,
      tool: isStuck ? -0.42 : -0.25,
    }
  }
  if (act === "stunned") {
    return {
      ...READY,
      hipX: -8,
      lean: -0.42,
      nod: -0.4,
      handX: 4,
      handY: 98,
      handBackX: -44,
      handBackY: 40,
      tool: 2.8,
    }
  }
  if (act === "held") {
    const kick = Math.sin(since * 0.9) * 12
    return {
      ...READY,
      roll: 1.55,
      handX: 30,
      handY: 90,
      handBackX: 34,
      handBackY: 70,
      footX: 16 + kick,
      footBackX: 6 - kick,
      tool: 0.4,
    }
  }
  if (act === "flung" || act === "down") {
    const isBackwards = vx * facing <= 0 ? 1 : -1
    const isRising = act === "down" && knight.health > 0 && since > 14
    if (isRising) return { ...READY, hipY: 24, lean: 0.8, handX: 44, handY: 8 }
    if (act === "down") {
      return {
        ...READY,
        handX: 26,
        handY: 74,
        handBackX: -20,
        handBackY: 52,
        tool: 1.7,
        roll: 1.5,
      }
    }
    return {
      ...READY,
      handX: 38,
      handY: 84,
      handBackX: -30,
      handBackY: 90,
      footX: 26,
      footY: 16,
      tool: 2.6,
      roll: isBackwards * Math.min(1.5, 0.6 + since * 0.09),
    }
  }
  if (hasWon) {
    const pump = Math.sin(clock * 0.16) * 8
    // Between two cheers, he leans on his sword and laughs.
    if (Math.sin(clock * 0.03) > 0.1) {
      return {
        ...READY,
        hipY: 39 + pump / 3,
        lean: -0.16,
        nod: -0.2,
        handBackX: 34,
        handBackY: 66 + pump / 3,
        tool: -1.5,
      }
    }
    return {
      ...READY,
      hipY: 41 + pump / 4,
      lean: -0.12,
      handBackX: -4,
      handBackY: 112 + pump,
      tool: 1.6,
    }
  }
  if (Math.abs(vx) > 0.4) {
    return {
      ...READY,
      ...stride(walked * 0.06 * (vx * facing < 0 ? -1 : 1), 20),
      lean: 0.12,
      handY: 56 + Math.sin(walked * 0.12) * 2,
      ...(knight.hasShield
        ? {}
        : { handX: 26, handY: 50, handBackX: 30, handBackY: 60, tool: 1.15 }),
    }
  }
  return knight.hasShield
    ? { ...READY, hipY: 39 + breath }
    : {
        // With both hands, and in no mood for waiting
        ...READY,
        hipY: 34 + breath,
        lean: 0.2,
        handX: 26,
        handY: 50 + breath,
        handBackX: 30,
        handBackY: 60 + breath,
        footX: 26,
        footBackX: -26,
        tool: 1.15,
      }
}

const drawSword = (pen: Pen, x: number, y: number, tool: number) => {
  const along = { x: Math.cos(tool), y: Math.sin(tool) }
  const at = (far: number, aside: number): readonly [number, number] => [
    x + along.x * far - along.y * aside,
    y + along.y * far + along.x * aside,
  ]
  pen.shape([at(8, -7), at(66, -7), at(82, 0), at(66, 7), at(8, 7)], BLADE)
  pen.mark([at(14, -2), at(64, -2)], 3, STEEL)
  pen.bar([at(8, -14), at(8, 14)], 6, SHIELD)
  pen.bar([at(-10, 0), at(2, 0)], 6, CLOTH)
}

export const drawKnight = (pen: Pen, pose: Pose, knight: Fighter): void => {
  const hip = { x: pose.hipX, y: pose.hipY }
  const neck = shoulderOf(pose, BACK)
  const nod = pose.lean + pose.nod
  const head = {
    x: neck.x + Math.sin(nod) * 18,
    y: neck.y + Math.cos(nod) * 18,
  }
  const turn = (x: number, y: number): readonly [number, number] => [
    head.x + x * Math.cos(nod) + y * Math.sin(nod),
    head.y + y * Math.cos(nod) - x * Math.sin(nod),
  ]

  const leg = (x: number, y: number, color: string) => {
    drawLimb(pen, {
      from: hip,
      to: { x, y: y + 6 },
      half: 22,
      bend: 1,
      width: 14,
      color,
    })
    pen.bar(
      [
        [x - 3, y + 6],
        [x + 10, y + 5],
      ],
      11,
      STEEL_DARK,
    )
  }
  leg(pose.footBackX, pose.footBackY, CLOTH)
  leg(pose.footX, pose.footY, CLOTH)

  const side = { x: Math.cos(pose.lean), y: -Math.sin(pose.lean) }
  pen.shape(
    [
      [hip.x - side.x * 17, hip.y - side.y * 17 - 9],
      [neck.x - side.x * 24, neck.y - side.y * 24 - 4],
      [neck.x, neck.y + 6],
      [neck.x + side.x * 24, neck.y + side.y * 24 - 4],
      [hip.x + side.x * 19, hip.y + side.y * 19 - 9],
    ],
    STEEL,
  )
  pen.mark(
    [
      [hip.x - side.x * 14, hip.y - side.y * 14 + 4],
      [hip.x + side.x * 16, hip.y + side.y * 16 + 4],
    ],
    7,
    CLOTH,
  )

  // A bucket of a helmet, with a slit and a plume
  pen.shape(
    [turn(-6, 20), turn(-34, 26), turn(-40, 8), turn(-26, 12), turn(-14, 10)],
    PLUME,
  )
  pen.shape(
    [
      turn(-18, -14),
      turn(-19, 12),
      turn(-8, 22),
      turn(10, 21),
      turn(20, 10),
      turn(23, -14),
    ],
    STEEL,
  )
  const isAngry = !knight.hasShield && knight.health > 0
  pen.mark([turn(2, 4), turn(20, isAngry ? 0 : 4)], 6, "#15121f")
  pen.dot(...turn(12, isAngry ? 2 : 4), 2.6, isAngry ? "#ff5a4a" : "#ffe9a8")
  pen.mark([turn(8, -6), turn(8, -11)], 3, STEEL_DARK)
  pen.mark([turn(15, -6), turn(15, -11)], 3, STEEL_DARK)

  drawLimb(pen, {
    from: { x: neck.x + 6, y: neck.y - 10 },
    to: { x: pose.handX, y: pose.handY },
    half: 24,
    bend: -1,
    width: 12,
    color: STEEL_DARK,
  })
  if (!knight.hasShield) pen.ball(pose.handX, pose.handY, 10, STEEL)

  drawSword(pen, pose.handBackX, pose.handBackY, pose.tool)
  drawLimb(pen, {
    from: { x: neck.x - 14, y: neck.y - 10 },
    to: { x: pose.handBackX, y: pose.handBackY },
    half: 28,
    bend: -1,
    width: 12,
    color: STEEL_DARK,
  })
  pen.ball(pose.handBackX, pose.handBackY, 10, STEEL)
  pen.ball(neck.x - 14, neck.y - 8, 12, STEEL)

  if (knight.hasShield) drawShield(pen, pose.handX + 8, pose.handY)
}

/** Seen a little from the side, tall enough to hide behind. */
const drawShield = (pen: Pen, x: number, y: number): void => {
  pen.shape(
    [
      [x - 13, y + 36],
      [x + 5, y + 42],
      [x + 17, y + 34],
      [x + 18, y - 10],
      [x + 5, y - 44],
      [x - 12, y - 14],
    ],
    SHIELD,
  )
  pen.mark(
    [
      [x + 5, y + 28],
      [x + 5, y - 26],
    ],
    5,
    SHIELD_MARK,
  )
  pen.mark(
    [
      [x - 6, y + 10],
      [x + 13, y + 10],
    ],
    5,
    SHIELD_MARK,
  )
}
