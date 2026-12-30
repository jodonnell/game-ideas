import { ATTACKS, MOST_LIGHTS } from "../sim/attacks"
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

const SKIN = "#f3c9a0"
const TUNIC = "#f4ead2"
const TUNIC_SHADE = "#d8c6a2"
const LEGS = "#3a4a7a"
const LEGS_BACK = "#2b3760"
const GLOVE = "#ff7a3d"
const GLOVE_BACK = "#cf5526"
const HAIR = "#6b3a2e"
const SCARF = "#ff4f5e"
const BACK = 32

/** Which of the light blows it is: they change hands, and the last one rises. */
const LIGHTS: readonly Partial<Pose>[] = [
  { handX: 88, handY: 52, handBackX: 0, handBackY: 60, lean: 0.3 },
  { handX: -4, handY: 58, handBackX: 92, handBackY: 50, lean: 0.42 },
  { handX: 70, handY: 98, handBackX: -10, handBackY: 44, lean: 0.02, hipY: 46 },
]

export const heroPose = (hero: Fighter, mood: Mood): Pose => {
  const { act, since, vx, height, rise, facing } = hero
  const { clock, walked, lights, hasWon, isStartled } = mood
  const isTired = hero.health < 30
  const breath = Math.sin(clock * (isTired ? 0.16 : 0.09))

  if (act === "light") {
    const { windUp, active } = ATTACKS.light
    const pose = LIGHTS[Math.max(1, lights) - 1]
    const feet = { footX: 30, footBackX: -24, hipX: 8, hipY: 36 }
    if (since < windUp) {
      return { ...STAND, ...feet, hipX: -2, lean: -0.12, handX: -8, handY: 58 }
    }
    // The last of a row goes up, but through whoever is before them.
    if (since === windUp && lights === MOST_LIGHTS) {
      return {
        ...STAND,
        ...feet,
        ...pose,
        handX: 78,
        handY: 60,
        hipY: 34,
        lean: 0.2,
      }
    }
    if (since < windUp + active + 7) return { ...STAND, ...feet, ...pose }
    return {
      ...STAND,
      ...feet,
      handX: 34,
      handY: 66,
      handBackX: 24,
      handBackY: 58,
    }
  }
  if (act === "heavy") {
    const { windUp, active } = ATTACKS.heavy
    if (since < windUp) {
      return {
        ...STAND,
        hipX: -14,
        hipY: 28,
        lean: -0.45,
        nod: 0.4,
        handX: 2,
        handY: 52,
        handBackX: -54,
        handBackY: 88,
        footX: 26,
        footBackX: -32,
        stretch: 0.94,
      }
    }
    const isOver = since >= windUp + active + 8
    return {
      ...STAND,
      hipX: isOver ? 14 : 24,
      hipY: 30,
      lean: isOver ? 0.75 : 0.62,
      handX: -26,
      handY: 44,
      handBackX: isOver ? 66 : 112,
      handBackY: isOver ? 14 : 54,
      footX: 46,
      footBackX: -34,
      stretch: isOver ? 1 : 1.04,
    }
  }
  if (act === "kick") {
    return {
      ...STAND,
      hipX: -4,
      hipY: 42,
      lean: -0.5,
      nod: 0.4,
      handX: 4,
      handY: 74,
      handBackX: -44,
      handBackY: 58,
      footX: 58,
      footY: 12,
      footBackX: -4,
      footBackY: 24,
    }
  }
  if (act === "throw") {
    const isWhiff = since > ATTACKS.throw.windUp + ATTACKS.throw.active
    return {
      ...STAND,
      hipX: 12,
      hipY: 32,
      lean: isWhiff ? 0.7 : 0.45,
      handX: 70,
      handY: isWhiff ? 30 : 62,
      handBackX: 62,
      handBackY: isWhiff ? 24 : 48,
      footX: 34,
      footBackX: -28,
    }
  }
  if (act === "hold") {
    const strain = Math.sin(since * 1.4) * 1.5
    return {
      ...STAND,
      hipY: 32 + strain,
      lean: -0.05,
      nod: -0.2,
      handX: 30,
      handY: 102 + strain,
      handBackX: -32,
      handBackY: 100 + strain,
      footX: 26,
      footBackX: -26,
    }
  }
  if (act === "letGo") {
    return {
      ...STAND,
      hipX: 18,
      hipY: 28,
      lean: 0.8,
      handX: 78,
      handY: 44,
      handBackX: 66,
      handBackY: 30,
      footX: 44,
      footBackX: -30,
    }
  }
  if (act === "landing") {
    return {
      ...STAND,
      hipY: 24,
      lean: 0.5,
      handX: 34,
      handY: 14,
      handBackX: -30,
      handBackY: 46,
      footX: 24,
      footBackX: -20,
      stretch: 0.9,
    }
  }
  if (act === "guard") {
    return {
      ...STAND,
      hipX: -8,
      hipY: 30,
      lean: -0.06,
      nod: 0.25,
      handX: 27,
      handY: 76,
      handBackX: 24,
      handBackY: 52,
      footX: 20,
      footBackX: -28,
      stretch: 0.95,
    }
  }
  if (act === "stunned") {
    return {
      ...STAND,
      hipX: -6,
      hipY: 36,
      lean: -0.55,
      nod: -0.5,
      handX: 32,
      handY: 76,
      handBackX: 18,
      handBackY: 88,
      footX: 24,
      footY: 4,
      footBackX: -22,
    }
  }
  if (act === "flung") {
    const isBackwards = vx * facing < 0 ? 1 : -1
    return {
      ...STAND,
      lean: -0.3,
      nod: -0.4,
      handX: 40,
      handY: 88,
      handBackX: 30,
      handBackY: 98,
      footX: 34,
      footY: 22,
      footBackX: 18,
      footBackY: 8,
      roll: isBackwards * Math.min(1.35, 0.5 + since * 0.05),
    }
  }
  if (act === "down") {
    // They push themselves up in the end.
    const isRising = hero.health > 0 && since > 14
    return isRising
      ? { ...STAND, hipY: 20, lean: 0.9, handX: 40, handY: 4, footX: 20 }
      : {
          ...STAND,
          hipY: 34,
          lean: 0,
          handX: 30,
          handY: 78,
          handBackX: -22,
          handBackY: 70,
          footX: 12,
          footBackX: -8,
          footBackY: 4,
          roll: 1.5,
        }
  }
  if (height > 0) {
    const isUp = rise > 0
    return {
      ...STAND,
      hipY: 44,
      lean: isUp ? 0.15 : 0,
      handX: isUp ? 22 : 34,
      handY: isUp ? 48 : 84,
      handBackX: isUp ? -20 : -30,
      handBackY: isUp ? 40 : 80,
      footX: isUp ? 12 : 16,
      footY: isUp ? 18 : 6,
      footBackX: isUp ? -14 : -12,
      footBackY: isUp ? 2 : 14,
      stretch: isUp ? 1.08 : 1,
    }
  }
  if (hasWon && isStartled) {
    return {
      ...STAND,
      hipX: -8,
      hipY: 46,
      lean: -0.3,
      nod: 0.2,
      handX: 12,
      handY: 96,
      handBackX: -22,
      handBackY: 98,
      footX: 24,
      footY: 8,
      footBackX: -22,
      stretch: 1.06,
    }
  }
  if (hasWon) {
    // Up and down with the fist: the victory pose
    const pump = Math.abs(Math.sin(clock * 0.13))
    return {
      ...STAND,
      hipY: 38 + pump * 8,
      lean: -0.12,
      nod: -0.25,
      handX: 34 + pump * 8,
      handY: 88 + pump * 30,
      handBackX: -24,
      handBackY: 42,
      footX: 22,
      footBackX: -16,
      stretch: 0.97 + pump * 0.06,
    }
  }
  if (Math.abs(vx) > 0.5) {
    const isBack = vx * facing < 0
    return {
      ...STAND,
      ...stride((isBack ? -walked : walked) * 0.05, isBack ? 18 : 26),
      lean: isBack ? -0.1 : 0.28,
      handX: isBack ? 26 : 16 + Math.sin(walked * 0.05) * 16,
      handY: isBack ? 66 : 54,
      handBackX: isBack ? 18 : 6 - Math.sin(walked * 0.05) * 16,
      handBackY: isBack ? 60 : 52,
    }
  }
  return {
    ...STAND,
    hipY: 38 + breath * 1.5,
    lean: isTired ? 0.42 : 0.1,
    nod: isTired ? 0.2 : 0,
    handX: 28,
    handY: (isTired ? 44 : 62) + breath * 2,
    handBackX: 20,
    handBackY: (isTired ? 40 : 54) + breath * 2,
    footX: 18,
    footBackX: -18,
  }
}

export const drawHero = (
  pen: Pen,
  pose: Pose,
  hero: Fighter,
  clock: number,
): void => {
  const hip = { x: pose.hipX, y: pose.hipY }
  const neck = shoulderOf(pose, BACK)
  const nod = pose.lean + pose.nod
  const head = {
    x: neck.x + Math.sin(nod) * 21,
    y: neck.y + Math.cos(nod) * 21,
  }
  const isHurt = ["stunned", "flung", "down"].includes(hero.act)

  const hand = { x: pose.handX, y: pose.handY }
  const handBack = { x: pose.handBackX, y: pose.handBackY }
  drawLimb(pen, {
    from: { x: neck.x, y: neck.y - 5 },
    to: handBack,
    half: 25,
    bend: -1,
    width: 11,
    color: TUNIC_SHADE,
  })
  pen.ball(handBack.x, handBack.y, 11, GLOVE_BACK)

  // The scarf trails after them.
  const wind = hero.vx * hero.facing * -2.2 - hero.rise * 0.2
  const wave = (n: number) => Math.sin(clock * 0.14 - n) * (3 + n * 2)
  pen.shape(
    [
      [neck.x - 4, neck.y + 9],
      [neck.x - 24 + wind * 0.6, neck.y + 7 + wave(1)],
      [neck.x - 48 + wind, neck.y - 2 + wave(2) - hero.rise],
      [neck.x - 44 + wind, neck.y - 14 + wave(2) - hero.rise],
      [neck.x - 20 + wind * 0.6, neck.y - 5 + wave(1)],
      [neck.x - 4, neck.y - 4],
    ],
    SCARF,
  )

  const leg = (x: number, y: number, color: string) => {
    drawLimb(pen, {
      from: hip,
      to: { x, y: y + 6 },
      half: 22,
      bend: 1,
      width: 12,
      color,
    })
    pen.bar(
      [
        [x - 2, y + 5],
        [x + 8, y + 4],
      ],
      9,
      HAIR,
    )
  }
  leg(pose.footBackX, pose.footBackY, LEGS_BACK)
  leg(pose.footX, pose.footY, LEGS)

  const side = { x: Math.cos(pose.lean), y: -Math.sin(pose.lean) }
  pen.shape(
    [
      [hip.x - side.x * 13, hip.y - side.y * 13 - 6],
      [neck.x - side.x * 14, neck.y - side.y * 14],
      [neck.x + side.x * 14, neck.y + side.y * 14],
      [hip.x + side.x * 14, hip.y + side.y * 14 - 6],
    ],
    TUNIC,
  )
  pen.mark(
    [
      [hip.x - side.x * 11, hip.y - side.y * 11 + 3],
      [hip.x + side.x * 12, hip.y + side.y * 12 + 3],
    ],
    6,
    HAIR,
  )

  pen.ball(head.x, head.y, 18, SKIN)
  // A tuft of hair that stands up to all of this
  const turn = (x: number, y: number): readonly [number, number] => [
    head.x + x * Math.cos(nod) + y * Math.sin(nod),
    head.y + y * Math.cos(nod) - x * Math.sin(nod),
  ]
  pen.shape(
    [
      turn(17, 6),
      turn(24, 20),
      turn(8, 18),
      turn(6, 30),
      turn(-6, 20),
      turn(-18, 25),
      turn(-19, 8),
      turn(-24, -4),
      turn(-13, -8),
      turn(-9, 7),
    ],
    HAIR,
  )
  const [eyeX, eyeY] = turn(9, 0)
  if (isHurt) {
    pen.mark([turn(5, 3), turn(11, 0), turn(5, -4)], 3, "#15121f")
  } else {
    pen.dot(eyeX, eyeY, 3.6, "#15121f")
    pen.mark([turn(4, 7), turn(14, 4)], 3, "#15121f")
  }
  // Gritted teeth, a shout, or a groan
  const isShouting = hero.act === "heavy" || hero.act === "letGo"
  if (isShouting || isHurt) pen.dot(...turn(11, -9), 4.5, "#7a2a2e")
  else pen.mark([turn(8, -9), turn(14, -8)], 2.5, "#8a5a44")
  // The scarf again, around the neck
  pen.bar(
    [
      [neck.x - 9, neck.y + 3],
      [neck.x + 10, neck.y + 1],
    ],
    9,
    SCARF,
  )

  drawLimb(pen, {
    from: { x: neck.x, y: neck.y - 6 },
    to: hand,
    half: 25,
    bend: -1,
    width: 11,
    color: TUNIC,
  })
  const isLit = hero.act === "heavy" || hero.act === "light"
  pen.ball(hand.x, hand.y, isLit ? 14 : 12, GLOVE)
  pen.mark(
    [
      [hand.x + 1, hand.y + 5],
      [hand.x + 7, hand.y - 1],
    ],
    4,
    GLOVE_BACK,
  )
  if (hero.act === "heavy") pen.ball(handBack.x, handBack.y, 15, GLOVE)
}
