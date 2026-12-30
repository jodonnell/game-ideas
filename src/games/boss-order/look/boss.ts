import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import {
  BOSS,
  EYE,
  hasBounced,
  hasSlammed,
  isAngry,
  isBounding,
  LANDED_STEPS,
  LEAP_FALL_STEPS,
  signSteps,
  type Boss,
} from "../sim/boss"
import { COLORS } from "./colors"
import { lidShape } from "./lid"
import { between, createSpring, smooth } from "./motion"

const TURN = Math.PI * 2
/** How long it bursts at the seams, once beaten, before it breaks. */
export const BREAK_STEPS = 62
const TEETH = 4
const MOUTH = { y: 34, width: 62 } as const

const drawStone = () => {
  const stone = new Graphics()
    .circle(0, 0, BOSS.reach + 4)
    .fill(COLORS.outline)
    .circle(0, 0, BOSS.reach)
    .fill(COLORS.stoneDark)
    .circle(0, 0, BOSS.reach - 9)
    .fill(COLORS.stone)
  // The furrows of a millstone, curved from the middle to the rim.
  for (let i = 0; i < 9; i += 1) {
    const angle = (i / 9) * TURN
    const at = (out: number, turn: number) =>
      [Math.cos(angle + turn) * out, Math.sin(angle + turn) * out] as const
    stone
      .moveTo(...at(40, 0))
      .quadraticCurveTo(...at(54, 0.12), ...at(BOSS.reach - 9, 0.5))
      .stroke({ color: COLORS.stoneDark, width: 5, cap: "round" })
  }
  // Chips out of the rim, so that one sees it turn.
  for (const angle of [0.5, 2.3, 3.3, 5.1]) {
    stone
      .circle(
        Math.cos(angle) * (BOSS.reach + 2),
        Math.sin(angle) * (BOSS.reach + 2),
        8,
      )
      .fill(COLORS.outline)
  }
  return stone
}

const CRACKS: readonly (readonly (readonly [number, number])[])[] = [
  [
    [-66, -18],
    [-48, -26],
    [-40, -44],
    [-22, -50],
  ],
  [
    [62, 26],
    [46, 18],
    [44, 2],
    [30, -4],
  ],
  [
    [18, -66],
    [24, -48],
    [40, -40],
    [52, -46],
  ],
  [
    [-60, 34],
    [-44, 26],
    [-42, 8],
    [-30, 2],
  ],
  [
    [8, 69],
    [2, 56],
    [16, 50],
    [32, 54],
  ],
]

const drawCracks = (cracks: Graphics, count: number, color: string) => {
  for (const crack of CRACKS.slice(0, count)) {
    cracks.moveTo(...crack[0])
    for (const point of crack.slice(1)) cracks.lineTo(...point)
    cracks.stroke({ color, width: 5, cap: "round", join: "round" })
  }
}

type Mood = Readonly<{
  /** How far the lid is down: 0 is wide open and 1 shut. */
  lid: number
  /** Above 0 it frowns. */
  frown: number
  /** How far its mouth is open, from 0 to 1. */
  gape: number
  /** Above 0 it is squashed, below it stretched. */
  squash: number
  tremble: number
}>

const CALM: Mood = { lid: 0.32, frown: 0.12, gape: 0, squash: 0, tremble: 0 }

const progressOf = (boss: Boss) => 1 - boss.stepsLeft / signSteps(boss)

const moodOf = (boss: Boss, isAlone: boolean, time: number): Mood => {
  const laugh = Math.abs(Math.sin(time * 0.22))
  if (boss.health === 0) {
    return { lid: 0, frown: -0.3, gape: 1, squash: 0, tremble: 5 }
  }
  if (isAlone && boss.act === "rest") {
    return { ...CALM, lid: 0.45, gape: laugh * 0.8, squash: laugh * 0.07 }
  }
  if (boss.act === "enter") {
    // It opens its eye after it has come down, and roars.
    const awake = 1 - boss.stepsLeft / LANDED_STEPS
    const roars = awake > 0.35 && awake < 0.9
    return {
      lid: awake < 0.25 ? 1 : 0.05,
      frown: roars ? 0.5 : 0,
      gape: roars ? 1 : 0,
      squash: roars ? -0.06 : 0,
      tremble: roars ? 3 : 0,
    }
  }
  if (isBounding(boss) && boss.act !== "rest") {
    // It crouches against the wall, and flies wide awake.
    const isGoing = boss.act === "attack"
    const squash = isGoing ? -0.1 : 0.3 * smooth(progressOf(boss) * 1.6)
    return { lid: 0, frown: 0.5, gape: 1, squash, tremble: isGoing ? 0 : 2 }
  }
  if (boss.attack === "roll" && boss.act !== "rest") {
    const isGoing = boss.act === "attack"
    return {
      lid: isGoing ? 0.4 : 0.05,
      frown: 0.5,
      gape: 0.35,
      squash: isGoing ? 0 : 0.05,
      tremble: isGoing ? 0 : 2,
    }
  }
  if (boss.attack === "leap" && boss.act === "sign") {
    const squash = 0.34 * smooth(progressOf(boss) * 1.6)
    return { lid: 0, frown: 0, gape: 0, squash, tremble: 1 }
  }
  if (boss.attack === "leap" && boss.act === "attack") {
    const isFalling = boss.stepsLeft < LEAP_FALL_STEPS
    return isFalling
      ? { lid: 0, frown: 0.4, gape: 1, squash: -0.25, tremble: 0 }
      : { lid: 0.3, frown: 0.5, gape: 0.25, squash: -0.05, tremble: 0 }
  }
  if (boss.attack === "stones" && boss.act !== "rest") {
    const isGoing = boss.act === "attack"
    return {
      lid: isGoing ? 0.4 : 0,
      frown: 0.3,
      gape: isGoing ? laugh * 0.7 : 1,
      squash: isGoing ? laugh * 0.07 : -0.08,
      tremble: isGoing ? 0 : 4,
    }
  }
  return isAngry(boss) ? { ...CALM, lid: 0.15, frown: 0.45 } : CALM
}

/** A crooked line while it is shut, and a mouth full of teeth as it opens. */
const drawMouth = (face: Graphics, open: number, inside: string) => {
  const half = MOUTH.width / 2
  const line = (side: 1 | -1) =>
    Array.from({ length: 2 * TEETH + 1 }, (_, i) => {
      const across = i / TEETH - 1
      const bow = Math.sqrt(1 - across * across) * open * 24 * side
      const zigzag = Math.abs(across) === 1 ? 0 : i % 2 ? 4 : -4
      return { x: across * half * (1 - 0.15 * open), y: MOUTH.y + bow + zigzag }
    })
  const top = line(-1)
  const bottom = line(1)
  face
    .poly([...top, ...bottom.toReversed()])
    .fill(inside)
    .stroke({ color: COLORS.outline, width: 5, join: "round" })
  if (open < 0.2) return
  for (const [edge, way] of [
    [top, 1],
    [bottom, -1],
  ] as const) {
    for (let i = 1; i < 2 * TEETH - 1; i += 2) {
      const from = edge[i]
      const to = edge[i + 1]
      face
        .poly([
          { x: from.x - 4, y: from.y },
          { x: to.x, y: to.y },
          { x: (from.x + to.x) / 2 - 2, y: from.y + way * (5 + 9 * open) },
        ])
        .fill(COLORS.stoneLight)
    }
  }
}

/** The boss: a face on a wheel, that turns with it. */
export const createBossLook = () => {
  const view = new Container()
  /** All that is squashed at once, from where it stands on the floor. */
  const shape = new Container()
  const wheel = new Container()
  const cracks = new Graphics()
  const face = new Graphics()
  const shade = new Graphics()
    .arc(0, 0, BOSS.reach, 0.2, Math.PI - 0.2)
    .quadraticCurveTo(0, BOSS.reach * 0.95, Math.cos(0.2) * BOSS.reach, 14)
    .fill({ color: COLORS.outline, alpha: 0.28 })
  const rays = new Graphics()
  const flash = new Graphics().circle(0, 0, BOSS.reach + 2).fill(COLORS.white)
  wheel.addChild(drawStone(), cracks, face)
  shape.addChild(wheel, shade, flash)
  view.addChild(rays, shape)

  const lid = createSpring(1)
  const frown = createSpring(0)
  const gape = createSpring(0)
  const squash = createSpring(0)
  const turn = createSpring(0)
  const lookX = createSpring(0)
  const lookY = createSpring(0)
  const lit = createSpring(0)
  let tremble = 0
  let spin = 0
  /** It ran into a wall, and sees stars for this many steps. */
  let dizzy = 0

  const turnOn = (before: Boss, now: Boss) => {
    if (isBounding(now) && now.act === "attack") {
      turn.goTo(turn.at(1) + 0.17 * now.facing, 1)
    } else if (now.attack === "roll" && now.act === "sign" && !now.isAgain) {
      // It leans back, and then spins faster and faster where it is.
      const progress = progressOf(now)
      spin = progress < 0.3 ? -0.03 : 0.3 * smooth((progress - 0.3) / 0.7)
      turn.goTo(turn.at(1) + spin * now.facing, 1)
    } else if (now.attack === "roll" && now.act === "attack") {
      const rolled = Math.abs(now.x - before.x) / BOSS.reach
      spin = Math.max(spin * 0.94, rolled)
      turn.goTo(turn.at(1) + spin * now.facing, 1)
    } else {
      spin = 0
      const upright = Math.round(turn.at(1) / TURN) * TURN
      turn.goTo(upright, 0.16)
    }
  }

  return {
    view,
    onStep(before: Boss, now: Boss, eyed: Vector | null, time: number) {
      const mood = moodOf(now, eyed === null, time)
      lid.goTo(mood.lid, 0.25)
      frown.goTo(mood.frown, 0.25)
      gape.goTo(mood.gape, 0.35)
      squash.goTo(mood.squash, 0.3)
      tremble = mood.tremble
      const hasLanded =
        hasSlammed(before, now) ||
        (before.y < now.y &&
          now.act === "enter" &&
          now.stepsLeft === LANDED_STEPS)
      if (hasLanded || hasBounced(before)) squash.set(0.42)
      lit.goTo(0, 0.35)
      const damage = before.health - now.health
      if (damage > 0) lit.set(0.25)
      if (damage > 1) {
        // Right in the eye: it winces.
        lit.set(0.6)
        lid.set(0.75)
        squash.set(-0.12)
      }
      dizzy = Math.max(0, dizzy - 1)
      const hasCrashed =
        before.act === "attack" &&
        before.attack === "roll" &&
        now.act !== "attack"
      if (hasCrashed) {
        dizzy = now.act === "rest" ? 46 : 14
        squash.set(-0.22)
      }
      turnOn(before, now)

      const x = (eyed?.x ?? now.x) - now.x
      const y = (eyed?.y ?? now.y) - 26 - now.y - EYE.y
      const length = Math.hypot(x, y) || 1
      const isDizzy = dizzy > 0
      const upwards = now.act === "sign" && now.attack !== "roll"
      lookX.goTo(isDizzy ? Math.cos(time * 0.4) : upwards ? 0 : x / length, 0.3)
      lookY.goTo(
        isDizzy ? Math.sin(time * 0.4) : upwards ? -1 : y / length,
        0.3,
      )
    },
    draw(
      before: Boss,
      now: Boss,
      alpha: number,
      time: number,
      /** How far it is to breaking, once it is beaten, from 0 to 1. */
      breaking: number,
    ) {
      view.visible = breaking < 1
      view.position.set(
        between(before.x, now.x, alpha) +
          Math.sin(time * 2.3) * (tremble + breaking * 9),
        between(before.y, now.y, alpha) + BOSS.reach,
      )
      const squashed = squash.at(alpha)
      shape.scale.set(1 + squashed * 0.8, 1 - squashed)
      shape.position.y = -BOSS.reach * (1 - squashed)
      const turned = turn.at(alpha)
      wheel.rotation = turned
      flash.alpha = lit.at(alpha)

      const angry = isAngry(now)
      const hurt = 1 - now.health / BOSS.health
      cracks.clear()
      if (angry) {
        const glow = 0.75 + 0.25 * Math.sin(time * 0.15)
        drawCracks(cracks, CRACKS.length, COLORS.danger)
        cracks.alpha = glow
      } else {
        cracks.alpha = 1
        drawCracks(cracks, Math.floor(hurt * 6), COLORS.stoneDark)
      }

      rays.clear()
      rays.position.y = -BOSS.reach
      // Light breaks out of it, in more and more places.
      const count = breaking > 0 ? Math.ceil(breaking * 9) : 0
      for (let i = 0; i < count; i += 1) {
        const angle = i * 2.4 + time * 0.012
        const wide = 0.03 + 0.07 * breaking
        const at = (side: number, out: number) => ({
          x: Math.cos(angle + side * wide) * out,
          y: Math.sin(angle + side * wide) * out,
        })
        // Fainter and fainter further out.
        for (let part = 1; part <= 6; part += 1) {
          const far = part * (60 + 190 * breaking)
          rays
            .poly([{ x: 0, y: 0 }, at(-1, far), at(1, far)])
            .fill({ color: COLORS.dangerLight, alpha: 0.06 + 0.12 * breaking })
        }
      }
      if (breaking > 0) flash.alpha = breaking ** 3 * 0.9

      const open = gape.at(alpha)
      face.clear()
      drawMouth(face, open, angry ? COLORS.danger : COLORS.mouth)

      face
        .circle(0, EYE.y, EYE.reach + 6)
        .fill(COLORS.outline)
        .circle(0, EYE.y, EYE.reach)
        .fill(angry ? COLORS.dangerLight : COLORS.eye)
      // It looks at the player, however it is turned.
      const seenX = lookX.at(alpha)
      const seenY = lookY.at(alpha)
      const cos = Math.cos(-turned)
      const sin = Math.sin(-turned)
      const pupilX = (seenX * cos - seenY * sin) * 12
      const pupilY = EYE.y + (seenX * sin + seenY * cos) * 12
      face
        .circle(pupilX, pupilY, angry ? 8 : 11)
        .fill(COLORS.outline)
        .circle(pupilX - 3, pupilY - 4, 3)
        .fill(COLORS.white)
      const side = seenX < 0 ? -1 : 1
      const tilt = frown.at(alpha) * side * 0.6
      const isBlinking = time % 210 < 7 && now.act === "rest"
      const down = isBlinking ? 1 : lid.at(alpha)
      if (down > 0.02) {
        face
          .poly(lidShape({ x: 0, y: EYE.y }, EYE.reach + 1, down, tilt))
          .fill(COLORS.stoneDark)
          .stroke({ color: COLORS.outline, width: 4, join: "round" })
      }
    },
  }
}
