import { Color, Container, FillGradient, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import {
  BOSS,
  EYE,
  crouch,
  hasBounced,
  hasCrashed,
  hasEntered,
  hasSlammed,
  isAngry,
  isBounding,
  LANDED_STEPS,
  peeksFor,
  LEAP_FALL_STEPS,
  ROAR_STEPS,
  signSteps,
  type Boss,
} from "../sim/boss"
import { COLORS } from "./colors"
import { lidShape } from "./lid"
import { drawHalo } from "./mill"
import { show } from "./show"
import { createStone, DRAWN, GROWN } from "./stone"
import { between, createSpring, smooth } from "./motion"

const TURN = Math.PI * 2
/** How long it bursts at the seams, once beaten, before it breaks. */
export const BREAK_STEPS = 62
const GLOAT_STEPS = 90
const RAYS = 9
/** How fast it shakes with laughter. */
const LAUGHS = 0.22
/** Whether so little of it is left that it is about to break. */
export const isBreaking = ({ health }: Boss) => health <= BOSS.health / 4
const RAY = { length: 1300, width: 130 } as const
const TEETH = 4
/** As far out as nothing ever breaks off. */
const SHADED = DRAWN - 21
/** Its eye, before all of it is grown. */
const SEEN = { y: EYE.y / GROWN, reach: EYE.reach / GROWN } as const
const MOUTH = { y: 34, width: 62 } as const

const CRACKS: readonly (readonly (readonly [number, number])[])[] = [
  [
    [-53, -14],
    [-48, -26],
    [-37, -41],
    [-22, -50],
  ],
  [
    [51, 21],
    [46, 18],
    [44, 2],
    [30, -4],
  ],
  [
    [14, -53],
    [24, -48],
    [39, -39],
    [41, -36],
  ],
  [
    [-48, 27],
    [-44, 26],
    [-42, 8],
    [-30, 2],
  ],
  [
    [6, 55],
    [2, 55],
    [16, 50],
    [28, 47],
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

const ROARING: Mood = {
  lid: 0,
  frown: 0.6,
  gape: 1,
  squash: -0.1,
  tremble: 5,
}

const progressOf = (boss: Boss) => 1 - boss.stepsLeft / signSteps(boss)

/** It looked to both sides, and now it sees the player. */
const SEES_AT = 54
const LOOKS_ON_AT = 72
export const seesSomebody = (boss: Boss) => peeksFor(boss) <= SEES_AT

const moodOf = (boss: Boss, isGlad: boolean, time: number): Mood => {
  const laugh = Math.abs(Math.sin(time * LAUGHS))
  if (boss.health === 0) {
    return { lid: 0, frown: -0.3, gape: 1, squash: 0, tremble: 5 }
  }
  if (isGlad && boss.act === "rest") {
    return { ...CALM, lid: 0.3, gape: laugh, squash: 0.14 - laugh * 0.2 }
  }
  if (peeksFor(boss) > 0) {
    // It looks around, until it sees somebody.
    return seesSomebody(boss)
      ? { lid: 0, frown: -0.3, gape: 0.45, squash: -0.09, tremble: 1.5 }
      : { ...CALM, lid: 0.42, frown: 0 }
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
  if (isBounding(boss)) {
    // It crouches against the wall, and flies wide awake.
    const isGoing = boss.act === "attack"
    const squash = isGoing ? -0.1 : crouch(boss)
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
    return { lid: 0, frown: 0, gape: 0, squash: crouch(boss), tremble: 1 }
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
      lid: isGoing ? 0.15 : 0,
      frown: 0.3,
      gape: isGoing ? laugh * 0.7 : 1,
      squash: isGoing ? laugh * 0.07 : -0.08,
      tremble: isGoing ? 0 : 4,
    }
  }
  // It breathes, and faster once it is angry.
  const breath = Math.sin(time * (isAngry(boss) ? 0.2 : 0.11)) * 0.035
  return isAngry(boss)
    ? { ...CALM, lid: 0.15, frown: 0.45, squash: breath }
    : { ...CALM, squash: breath }
}

/** A crooked line while it is shut, and a mouth full of teeth as it opens. */
const drawMouth = (
  face: Graphics,
  open: number,
  inside: string,
  /** How far the lower teeth are to the side: it grinds them. */
  aside: number,
) => {
  const half = MOUTH.width / 2
  const line = (side: 1 | -1) =>
    Array.from({ length: 2 * TEETH + 1 }, (_, i) => {
      const across = i / TEETH - 1
      const bow = Math.sqrt(1 - across * across) * open * 24 * side
      const zigzag = Math.abs(across) === 1 ? 0 : i % 2 ? 4 : -4
      return { x: across * half * (1 - 0.15 * open), y: MOUTH.y + bow + zigzag }
    })
  const top = line(-1)
  const bottom = line(1).map(({ x, y }) => ({
    x: x + aside,
    y: y + Math.abs(aside),
  }))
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

/** Rays of light, fainter and fainter further out. */
const drawRays = () => {
  const light = new FillGradient({
    end: { x: 1, y: 0 },
    colorStops: [
      { offset: 0, color: COLORS.eye },
      { offset: 1, color: new Color(COLORS.dangerLight).setAlpha(0) },
    ],
  })
  return Array.from({ length: RAYS }, () =>
    new Graphics()
      .poly([
        { x: 0, y: 0 },
        { x: RAY.length, y: -RAY.width },
        { x: RAY.length, y: RAY.width },
      ])
      .fill(light),
  )
}

/** The boss: a face on a wheel that turns behind it. */
export const createBossLook = () => {
  const view = new Container()
  /** All that is squashed at once, from where it stands on the floor. */
  const shape = new Container()
  /** What turns. The face doesn't, so that one can always read it. */
  const wheel = new Container()
  const stone = createStone()
  const cracks = new Graphics()
  const face = new Graphics()
  const shade = new Graphics()
    .arc(0, 0, SHADED, 0.2, Math.PI - 0.2)
    .quadraticCurveTo(0, SHADED * 0.95, Math.cos(0.2) * SHADED, 14)
    .fill({ color: COLORS.outline, alpha: 0.28 })
  const rays = new Container()
  rays.addChild(...drawRays())
  cracks.scale.set(0.9)
  const halo = drawHalo(COLORS.dangerLight, 0.9, 190)
  halo.y = -BOSS.reach
  wheel.addChild(stone.view, cracks)
  shape.addChild(wheel, shade, stone.flash, face)
  view.addChild(halo, rays, shape)

  const lid = createSpring(1)
  const frown = createSpring(0)
  const gape = createSpring(0)
  const squash = createSpring(0)
  const turn = createSpring(0)
  const lookX = createSpring(0)
  const lookY = createSpring(0)
  const lit = createSpring(0)
  const pushed = createSpring(0)
  /** It hops with joy once it has won. */
  const hop = createSpring(0)
  let tremble = 0
  let spin = 0
  /** It ran into a wall, and sees stars for this many steps. */
  let dizzy = 0
  /** It hit the player, and is glad for this many steps. */
  let gloating = 0
  /** It got angry, and roars for this many steps. */
  let roaring = 0

  const turnOn = (before: Boss, now: Boss) => {
    if (now.health === 0) {
      turn.goTo(turn.at(1), 1)
    } else if (isBounding(now) && now.act === "attack") {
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
    /** Breaks a bit off where it was hit, seen from its middle. */
    chip: ({ x, y }: Vector, size: "small" | "large") =>
      stone.chip(Math.atan2(y, x) - turn.at(1), size),
    /** Pushes it back a little: it is shot. */
    push(direction: 1 | -1, amount: number) {
      pushed.set(direction * amount)
    },
    gloat() {
      gloating = GLOAT_STEPS
    },
    /** Something heavy came down close by. */
    jolt() {
      squash.set(0.13)
    },
    onStep(
      before: Boss,
      now: Boss,
      eyed: Vector,
      isAlone: boolean,
      time: number,
    ) {
      gloating = Math.max(0, gloating - 1)
      const isGlad = isAlone || gloating > 0
      if (isAngry(now) && !isAngry(before)) roaring = ROAR_STEPS
      roaring = Math.max(0, roaring - 1)
      const roars = roaring > 10 && now.act === "rest"
      const mood = roars ? ROARING : moodOf(now, isGlad, time)
      lid.goTo(mood.lid, 0.25)
      frown.goTo(mood.frown, 0.25)
      gape.goTo(mood.gape, 0.35)
      squash.goTo(mood.squash, 0.3)
      const hops = isAlone && now.act === "rest"
      hop.goTo(hops ? 34 * Math.abs(Math.sin(time * LAUGHS)) : 0, 0.5)
      tremble = mood.tremble
      const hasLanded = hasEntered(before, now) || hasSlammed(before, now)
      if (hasLanded || (now.health > 0 && hasBounced(before))) squash.set(0.5)
      lit.goTo(0, 0.35)
      pushed.goTo(0, 0.3)
      const damage = before.health - now.health
      if (damage > 0) {
        // It squints a little more with each shot.
        lit.set(0.35)
        lid.set(Math.max(lid.at(1), Math.min(0.5, lid.at(1) + 0.14)))
      }
      if (damage > 1) {
        // Right in the eye: it winces.
        lit.set(0.8)
        lid.set(0.75)
        squash.set(-0.12)
      }
      dizzy = Math.max(0, dizzy - 1)
      if (hasCrashed(before, now)) {
        dizzy = now.act === "rest" ? 46 : 14
        squash.set(-0.22)
      }
      turnOn(before, now)

      const peeks = peeksFor(now)
      if (peeks > 0 && !seesSomebody(now)) {
        lookX.goTo(peeks > LOOKS_ON_AT ? 1 : -1, 0.35)
        lookY.goTo(0, 0.3)
        return
      }
      // It hangs in upside down.
      const way = peeks > 0 ? -1 : 1
      const x = (eyed.x - now.x) * way
      const y = (eyed.y - now.y) * way - EYE.y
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
          pushed.at(alpha) +
          Math.sin(time * 2.3) * (tremble + breaking * 9),
        between(before.y, now.y, alpha) + BOSS.reach - hop.at(alpha),
      )
      shape.rotation = peeksFor(now) > 0 ? Math.PI : 0
      const squashed = squash.at(alpha)
      shape.scale.set(GROWN * (1 + squashed * 0.8), GROWN * (1 - squashed))
      // Squashed against a wall, it still shows all of itself.
      const wide = BOSS.reach * (1 + squashed * 0.8)
      shape.position.x =
        Math.max(wide, Math.min(FIELD.width - wide, view.x)) - view.x
      shape.position.y = -BOSS.reach * (1 - squashed)
      const turned = turn.at(alpha)
      wheel.rotation = turned
      stone.flash.rotation = turned
      stone.flash.alpha = lit.at(alpha)

      const angry = isAngry(now)
      const hurt = 1 - now.health / BOSS.health
      cracks.clear()
      if (angry) {
        const light = isBreaking(now) ? COLORS.eye : COLORS.danger
        drawCracks(cracks, CRACKS.length, light)
        cracks.alpha = 0.75 + 0.25 * Math.sin(time * 0.15)
      } else {
        drawCracks(cracks, Math.floor(hurt * 6), COLORS.stoneDark)
      }

      rays.position.y = -BOSS.reach
      // Light breaks out of it, in more and more places.
      rays.children.forEach((ray, i) => {
        ray.visible = i < breaking * RAYS
        ray.rotation = i * 2.4 + time * 0.012
        ray.scale.set(0.3 + 0.9 * breaking)
        ray.alpha = 0.5 + 0.5 * breaking
      })
      // It glows from within once little of it is left, as a heart beats.
      const beat = Math.max(0, Math.sin(time * 0.2)) ** 2
      show(halo, isBreaking(now) && breaking === 0 ? 0.35 + 0.65 * beat : 0)
      if (breaking > 0) stone.flash.alpha = breaking ** 3 * 0.9

      const open = gape.at(alpha)
      face.clear()
      const grinds = now.act === "rest" && now.health > 0 && open < 0.2
      const aside = grinds ? Math.sin(time * (angry ? 0.45 : 0.25)) * 5 : 0
      drawMouth(face, open, angry ? COLORS.danger : COLORS.mouth, aside)

      if (now.act === "sign" && now.health > 0) {
        // In the player's own colour: it can be shot there now.
        const lights = 0.65 + 0.35 * Math.sin(time * 0.35)
        face
          .circle(0, SEEN.y, SEEN.reach + 12)
          .fill({ color: COLORS.player, alpha: lights })
      }
      face
        .circle(0, SEEN.y, SEEN.reach + 6)
        .fill(COLORS.outline)
        .circle(0, SEEN.y, SEEN.reach)
        .fill(angry ? COLORS.dangerLight : COLORS.eye)
      const seenX = lookX.at(alpha)
      const seenY = lookY.at(alpha)
      const pupilX = seenX * 12
      const pupilY = SEEN.y + seenY * 12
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
          .poly(lidShape({ x: 0, y: SEEN.y }, SEEN.reach + 1, down, tilt))
          .fill(COLORS.stoneDark)
          .stroke({ color: COLORS.outline, width: 4, join: "round" })
      }
    },
  }
}
