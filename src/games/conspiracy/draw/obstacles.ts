import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { CUES, type Cue } from "../sim/course"
import { beatAt } from "../sim/tempo"
import { SPAT_AT } from "../sound/arrangement"
import {
  answeredAt,
  DARK,
  isWithFriends,
  type Obstacle,
  OUTLINE,
} from "./obstacle"
import { createBats } from "./bats"
import { createFork } from "./fork"
import { createHand } from "./hand"
import { createRoller } from "./roller"
import { createSleeper } from "./sleeper"
import { createWall } from "./wall"
import { foeColor, mixColors, type paletteAt } from "./palette"
import {
  BEAT_WIDTH,
  CHEST,
  CLEARANCE,
  DANGER,
  GROUND,
  MARGIN,
  MET_AT,
  potColor,
  REACH,
  RUNNER_X,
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
  smooth,
  taper,
} from "./shapes"
import { backAt, FLIGHT, hitAt, mouthAt, SPAT } from "./king"
import { createTroll } from "./troll"

const WHITE = 0xffffff
const TONGUE = 0xd8364a
const GUMS = 0x7a1230
/** How far the lids of its eyes are down: bored, eager, doubtful, or very tired */
const LIDS = [
  [0.75, 0.75],
  [0, 0],
  [1.15, 0.15],
  [1.3, 1.05],
] as const
/** The ground yawns. It snaps shut as the runner lands on the other side. */
const createMouth = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const graphics = new Graphics()
  const eyes = [0, 1].map((i) => {
    const eye = new Graphics()
      .circle(0, 0, 17)
      .fill(DARK)
      .circle(0, 0, 14)
      .fill(WHITE)
    const pupil = new Graphics().circle(0, 0, 6).fill(DARK)
    const lid = new Graphics().rect(-17, -18, 34, 18).fill(WHITE)
    const mask = new Graphics().circle(0, 0, 15).fill(WHITE)
    lid.mask = mask
    const all = new Container()
    all.addChild(eye, pupil, mask, lid)
    all.position.set(i * 36, -16 - i * 5)
    return { all, eye, pupil, lid }
  })
  const lids =
    LIDS[CUES.slice(0, index).filter(({ kind }) => kind === "mouth").length % 4]
  const face = new Container()
  face.addChild(...eyes.map(({ all }) => all))
  container.addChild(graphics, face)

  const from = (MET_AT[index] + 0.1) * BEAT_WIDTH
  const to = (Math.min(cue.until, cue.at + 2.4) - 0.22) * BEAT_WIDTH
  const middle = (from + to) / 2
  const widest = (to - from) / 2
  const teeth = Math.max(2, Math.round(widest / 42))

  return {
    container,
    draw({ beat, camera, palette, state }) {
      container.x = middle - camera
      const yawn = smooth(ramp(beat, cue.at - 4.2, cue.at - 3.2))
      const dodge = state.dodges[index]
      // It bites on whoever walks into it, but they don't taste good.
      const bitten = dodge?.isHit ? beatAt(dodge.at) : null
      const lands = cue.until + 0.2
      const isFull = bitten !== null && beat < mix(bitten, lands, SPAT_AT)
      const shut =
        bitten !== null && beat < lands - 0.1
          ? isFull
            ? ramp(beat, bitten, bitten + 0.12)
            : 0.25
          : ramp(beat, cue.until - 0.12, cue.until + 0.06)
      const chewing =
        (isFull ? 0.12 * Math.sin(beat * 30) ** 2 : 0.06 * pulse(beat)) *
        (isFull ? 1 : 1 - shut)
      const open =
        (0.4 + 0.6 * overshoot(yawn) + chewing) *
        (isFull ? 1 - 0.8 * shut : 1 - shut)
      const half = mix(widest * 0.94, widest * (0.9 + 0.1 * yawn), 1 - shut)
      const deep = 16 + 84 * open
      const lip = GROUND + 1
      const skin = foeColor(palette, "ground", 0.42)

      graphics.clear()
      // The lips bulge out of the ground.
      graphics
        .moveTo(-half - 40, lip + 6)
        .quadraticCurveTo(-half - 18, lip - 24, -half + 6, lip + 2)
        .lineTo(half - 6, lip + 2)
        .quadraticCurveTo(half + 18, lip - 28, half + 50, lip + 6)
        .lineTo(half + 22, lip + deep * 0.9)
        .quadraticCurveTo(
          0,
          lip + deep * 1.3 + 22,
          -half - 18,
          lip + deep * 0.8,
        )
        .closePath()
        .fill(skin)
        .stroke({ width: OUTLINE, color: DARK, join: "round" })
      graphics
        .moveTo(-half, lip - 4)
        .quadraticCurveTo(-half * 0.95, lip + deep, 0, lip + deep)
        .quadraticCurveTo(half * 0.95, lip + deep, half, lip - 4)
        .closePath()
        .fill(GUMS)
      graphics
        .moveTo(-half * 0.86, lip - 4)
        .quadraticCurveTo(-half * 0.8, lip + deep * 0.86, 0, lip + deep * 0.88)
        .quadraticCurveTo(half * 0.8, lip + deep * 0.86, half * 0.86, lip - 4)
        .closePath()
        .fill(DARK)
      if (open > 0.2) {
        const wag = 0.16 * half * Math.sin(beat * Math.PI)
        graphics
          .ellipse(wag, lip + deep * 0.78, half * 0.42, deep * 0.16)
          .fill(TONGUE)
          .ellipse(
            wag - half * 0.06,
            lip + deep * 0.73,
            half * 0.26,
            deep * 0.05,
          )
          .fill(0xf0697a)
      }
      // A few large teeth on each side, that mesh when it bites
      for (const side of [-1, 1]) {
        for (let i = 0; i < teeth; i += 1) {
          const share = (i + 0.4) / teeth
          const x = side * half * (1 - share * mix(0.42, 0.96, shut))
          const high = (46 + 12 * scatter(index, i)) * (1 - 0.4 * share)
          const base = lip + 6 + deep * share * 0.62 * (1 - shut)
          const lean = -side * 10 * (1 - shut)
          graphics
            .poly([x - 14, base, x + 14, base, x + lean, base - high])
            .fill(DANGER)
            .stroke({ width: 3.5, color: DARK, join: "round" })
        }
      }

      // Its eyes sink into the ground once it has bitten on nothing.
      face.x = half + 16
      face.y = lip - 8 - 7 * pulse(beat) + 46 * shut
      face.visible = shut < 1
      const isLooking = beat < cue.until
      const isPlotting = isWithFriends(beat, cue.at - 3)
      eyes.forEach(({ pupil, lid }, i) => {
        const away = RUNNER_X - (container.x + face.x)
        pupil.x = isPlotting ? 8 : clamp(away / 40, -7, 7)
        pupil.y = isLooking ? 0 : 3
        lid.tint = skin
        // Half closed while it waits, and squeezed as it bites on nothing
        lid.scale.y = mix(mix(1.9, lids[i], yawn), 2, shut)
      })
    },
  }
}

/** Something heavy with a bad temper comes down from the roof. */
const createBrow = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const from = (MET_AT[index] + 0.16) * BEAT_WIDTH
  const to = (cue.until - 0.12) * BEAT_WIDTH
  const width = Math.max(110, to - from)
  const isFist = cue.kind === "fist"
  const tall = GROUND - CLEARANCE + MARGIN + 60

  const rock = new Graphics()
  const teeth = new Graphics()
  if (isFist) {
    const arm = width * 0.3
    const outline = { width: OUTLINE, color: DARK, join: "round" } as const
    rock
      .poly(
        cut(
          [
            { x: width / 2 - arm, y: -tall },
            { x: width / 2 - arm * 0.8, y: -120 },
            { x: width / 2 + arm * 0.8, y: -120 },
            { x: width / 2 + arm, y: -tall },
          ],
          7,
          index,
          90,
        ),
      )
      .fill(WHITE)
      .stroke(outline)
      .roundRect(-6, -146, width + 12, 112, 34)
      .fill(WHITE)
      .stroke(outline)
    const finger = (width + 12) / 4
    for (let i = 0; i < 4; i += 1) {
      const x = -6 + i * finger
      rock
        .roundRect(x + 1, -82, finger - 2, 78 + (i % 2) * 5, 14)
        .fill(WHITE)
        .stroke(outline)
      // Long nails
      teeth.poly([
        x + 6,
        -16,
        x + finger - 6,
        -16,
        x + finger / 2,
        8 + (i % 2) * 6,
      ])
    }
  } else {
    rock
      .poly(
        cut(
          [
            // It gets wider where it grows out of the roof, and has a heavy brow
            // and a heavier jaw.
            { x: width + 120, y: -tall },
            { x: -120, y: -tall },
            { x: -58, y: -330 },
            { x: -24, y: -250 },
            { x: -46, y: -176 },
            { x: -8, y: -142 },
            { x: -14, y: -92 },
            { x: -34, y: -58 },
            { x: -16, y: -18 },
            { x: width * 0.5, y: -26 },
            { x: width + 16, y: -18 },
            { x: width + 36, y: -62 },
            { x: width + 10, y: -110 },
            { x: width + 16, y: -146 },
            { x: width + 48, y: -184 },
            { x: width + 24, y: -262 },
            { x: width + 62, y: -340 },
            { x: width + 120, y: -tall },
          ],
          9,
          index,
          48,
        ),
      )
      .fill(WHITE)
      .stroke({ width: OUTLINE, color: DARK, join: "round" })
    // The side that is turned away from the fires, and what is below its brow
    rock
      .poly([
        width + 112,
        -tall,
        width + 58,
        -340,
        width + 20,
        -262,
        width + 42,
        -186,
        width + 11,
        -146,
        width + 5,
        -110,
        width + 30,
        -62,
        width + 11,
        -25,
        width * 0.86,
        -27,
        width * 0.96,
        -70,
        width * 0.86,
        -120,
        width * 0.92,
        -180,
        width * 0.84,
        -262,
        width * 0.94,
        -340,
        width * 0.9,
        -tall,
      ])
      .poly([
        -4,
        -142,
        width * 0.38,
        -156,
        width * 0.86,
        -142,
        width * 0.4,
        -128,
      ])
      .fill(0xb9b9c8)
    // A nose, and wrinkles on its forehead
    rock
      .ellipse(width * 0.4, -78, 30, 22)
      .fill(0xdcdce4)
      .stroke({ width: 5, color: DARK, alpha: 0.6 })
    for (let i = 0; i < 3; i += 1) {
      const y = -205 - i * 34
      rock
        .moveTo(width * (0.1 + 0.07 * i), y + 8)
        .lineTo(width * (0.3 + 0.05 * i), y - 9)
        .lineTo(width * (0.52 - 0.04 * i), y - 1)
        .lineTo(width * (0.76 - 0.06 * i), y - 7 + 6 * (i % 2))
        .stroke({
          width: 5,
          color: DARK,
          alpha: 0.35,
          cap: "round",
          join: "round",
        })
    }
    const count = Math.round(width / 38)
    for (let i = 0; i < count; i += 1) {
      const x = (i * width) / count
      const high = 24 + 10 * scatter(index, i)
      teeth.poly([x + 2, -28, x + width / count - 2, -28, x + 16, high - 28])
    }
  }
  teeth.fill(DANGER).stroke({ width: 3.5, color: DARK, join: "round" })

  const eyeY = isFist ? -112 : -122
  const apart = isFist ? 24 : Math.min(60, width * 0.24)
  const eyeX = isFist ? width / 2 : width * 0.4
  const face = new Graphics()
  const pupils = new Graphics()
  container.addChild(teeth, rock, face, pupils)

  return {
    container,
    draw({ beat, camera, palette, state }) {
      const dodge = state.dodges[index]
      const lands = dodge?.isHit ? beatAt(dodge.at) : null
      // It sits down on whoever stands in the way.
      const press =
        lands === null
          ? 0
          : ramp(beat, lands, lands + 0.08) -
            ramp(beat, cue.until, cue.until + 0.2)
      const fall = ramp(beat, cue.at - 3.25, cue.at - 3)
      const leave = smooth(ramp(beat, cue.until + 0.35, cue.until + 1.6))
      const bounce = Math.sin(Math.PI * ramp(beat, cue.at - 3, cue.at - 2.6))
      container.x = from - camera
      container.y =
        GROUND -
        CLEARANCE -
        mix(250, 0, fall ** 2) -
        14 * bounce +
        26 * press -
        420 * leave -
        5 * pulse(beat)
      const skin = foeColor(palette, "near", 0.44)
      rock.tint = skin

      const isAngry = beat < cue.until
      const size = isFist ? 14 : 28
      face.clear()
      pupils.clear()
      for (const side of [-1, 1]) {
        const x = eyeX + side * apart
        face
          .ellipse(x, eyeY, size, size * (isAngry ? 0.72 : 1))
          .fill(palette.glow)
        const away = RUNNER_X - (container.x + x)
        pupils
          .ellipse(
            x +
              (isWithFriends(beat, cue.at - 3)
                ? size * 0.5
                : clamp(away / 30, -size * 0.45, size * 0.45)),
            eyeY + size * 0.2,
            size * 0.36,
            size * 0.5,
          )
          .fill(DARK)
        const slant = isAngry ? side * -9 : side * 5
        pupils
          .moveTo(x - size * 1.5, eyeY - size * 0.75 - slant)
          .lineTo(x + size * 1.5, eyeY - size * 0.75 + slant)
          .stroke({ width: size * 0.5, color: DARK, cap: "round" })
      }
    },
  }
}

const POT_CRACKS = [
  [-0.95, -0.1, -0.4, 0.12, -0.12, -0.2, 0.3, 0.04, 0.62, -0.3],
  [-0.12, -0.2, 0.02, -0.55, -0.12, -0.8],
  [0.3, 0.04, 0.34, 0.42, 0.62, 0.6],
  [-0.4, 0.12, -0.36, 0.5, -0.56, 0.7],
]
/** From the edges in, so that its face can still be seen */
const ROCK_CRACKS = [
  [0.1, -1, 0.02, -0.72, 0.14, -0.6, 0.02, -0.38],
  [0.02, -0.72, -0.2, -0.6, -0.3, -0.5],
  [-0.98, 0.2, -0.76, 0.12, -0.66, 0.28],
  [0.96, 0.24, 0.78, 0.2, 0.66, 0.36],
  [0.1, 1, 0.04, 0.86, 0.16, 0.74],
]

/** A crack through something round, that shines */
const drawCrack = (
  graphics: Graphics,
  radius: number,
  cracks: readonly (readonly number[])[],
) => {
  const lines = cracks.map((line) => line.map((at) => at * radius))
  for (const line of lines) graphics.poly(taper(line, radius * 0.34))
  graphics.fill(DARK)
  for (const line of lines) graphics.poly(taper(line, radius * 0.19))
  return graphics.fill(WEAK)
}

/** What is thrown: crockery, and small things that would rather not be. */
const drawMissile = (index: number, radius: number, isRock: boolean) => {
  const graphics = new Graphics()
  if (isRock) {
    const around = Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 9) * 2 * Math.PI
      const far = radius * (0.88 + 0.24 * scatter(index, i))
      return { x: Math.cos(angle) * far, y: Math.sin(angle) * far }
    })
    graphics
      .poly(cut(around, 4, index, 60))
      .fill(0x6a5d78)
      .stroke({ width: 4, color: DARK, join: "round" })
    drawCrack(graphics, radius, ROCK_CRACKS)
    for (const side of [-1, 1]) {
      const x = side * radius * 0.36
      graphics
        .circle(x, -radius * 0.1, radius * 0.24)
        .fill(0xffe27a)
        .circle(x - radius * 0.08, -radius * 0.06, radius * 0.11)
        .fill(DARK)
        .moveTo(x - radius * 0.3, -radius * (0.34 - side * 0.12))
        .lineTo(x + radius * 0.3, -radius * (0.34 + side * 0.12))
        .stroke({ width: radius * 0.14, color: DARK, cap: "round" })
    }
    graphics
      .poly([
        -radius * 0.5,
        radius * 0.34,
        radius * 0.5,
        radius * 0.3,
        radius * 0.3,
        radius * 0.64,
        -radius * 0.32,
        radius * 0.62,
      ])
      .fill(DARK)
    return graphics
  }
  const color = potColor(index)
  graphics
    .ellipse(0, 0, radius, radius * 0.92)
    .fill(color)
    .stroke({ width: 4, color: DARK })
    .rect(-radius * 0.62, -radius * 1.14, radius * 1.24, radius * 0.36)
    .fill(color)
    .stroke({ width: 4, color: DARK, join: "round" })
  return drawCrack(graphics, radius, POT_CRACKS)
}

type Place = Readonly<{ x: number; y: number }>
const arc = (from: Place, to: Place, share: number, high: number): Place => ({
  x: mix(from.x, to.x, share),
  y: mix(from.y, to.y, share) - high * 4 * share * (1 - share),
})

type Missile = Readonly<{
  container: Container
  /** Draws it where it is at a beat, with a trail that shows where from. */
  draw: (
    beat: number,
    placeAt: (beat: number) => Place & Readonly<{ size?: number }>,
    spin: number,
  ) => void
  /** Draws what is left of it, so many beats after it broke. */
  breakAt: (place: Place, after: number) => void
}>

const createMissile = (
  index: number,
  radius: number,
  isRock: boolean,
): Missile => {
  const container = new Container()
  const trail = new Graphics()
  const body = drawMissile(index, radius, isRock)
  const color = isRock ? 0x6a5d78 : potColor(index)
  const pieces = Array.from({ length: 7 }, (_, i) =>
    new Graphics()
      .poly([-radius * 0.5, 0, radius * 0.1, -radius * 0.45, radius * 0.4, 8])
      .fill(i % 3 === 0 ? WEAK : color)
      .stroke({ width: 3, color: DARK, join: "round" }),
  )
  container.addChild(trail, body, ...pieces)
  const show = (isWhole: boolean) => {
    trail.visible = isWhole
    body.visible = isWhole
    for (const piece of pieces) piece.visible = !isWhole
  }
  return {
    container,
    draw(beat, placeAt, spin) {
      show(true)
      const { x, y, size = 1 } = placeAt(beat)
      body.position.set(x, y)
      body.scale.set(size)
      body.rotation = spin
      trail.clear()
      if (isRock) {
        // Still far away, it glows, or it would be lost among his teeth.
        const near = clamp((size - 0.16) / 0.84)
        const wide = Math.max(radius * size * 1.35, 30)
        trail
          .circle(x, y, wide * 1.45)
          .fill({ color: WEAK, alpha: 0.35 * (1 - near) })
          .circle(x, y, wide)
          .fill({ color: 0xfff3b8, alpha: 0.9 * (1 - near) })
      }
      for (let i = 1; i <= 7; i += 1) {
        const place = placeAt(beat - i * 0.07)
        const { size: wide = 1 } = place
        trail.circle(place.x, place.y, radius * wide * (0.8 - i * 0.1))
        trail.fill({ color: WEAK, alpha: 0.3 - i * 0.035 })
      }
    },
    breakAt({ x, y }, after) {
      show(false)
      pieces.forEach((piece, i) => {
        // Each its own way and speed, as a ring of them looks like a flower.
        const angle =
          ((i + 1.3 * scatter(index, i)) / pieces.length) * 2 * Math.PI
        const fast = 90 + 260 * scatter(index, i + 20)
        const off = radius * (0.2 + 0.7 * scatter(index, i + 40))
        piece.scale.set(0.55 + 0.75 * scatter(index, i + 60))
        piece.position.set(
          x + Math.cos(angle) * off + (Math.cos(angle) * fast + 210) * after,
          y +
            Math.sin(angle) * off +
            Math.sin(angle) * fast * after -
            120 * after +
            460 * after ** 2,
        )
        piece.rotation = angle + after * 7
        piece.alpha = clamp(2.4 - 2 * after)
      })
    },
  }
}

/** In how many beats a pot is at the spoon that strikes it */
const MEETS = 0.07

/**
 * A troll is let down on a rope, and throws something. Struck back, it bounces off
 * the roof and breaks on the one who threw it, in time with what the strike plays.
 */
const createThrower = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const troll = createTroll(index + 3)
  const rope = new Graphics()
    .moveTo(0, -620)
    .lineTo(0, -30)
    .stroke({ width: 7, color: DARK })
  const bucket = new Graphics()
    .poly([-58, -18, 58, -18, 44, 44, -44, 44])
    .fill(0x6b4226)
    .stroke({ width: 5, color: DARK, join: "round" })
    .rect(-61, -24, 122, 13)
    .fill(0xb9793f)
    .stroke({ width: 4, color: DARK })
  const missile = createMissile(index, 40, false)
  const gondola = new Container()
  troll.container.scale.set(0.82)
  gondola.addChild(rope, troll.container, bucket)
  container.addChild(gondola, missile.container)

  const home: Place = {
    x: (cue.at + 2.75) * BEAT_WIDTH,
    y: GROUND - 250 - 40 * scatter(index, 3),
  }
  const hands: Place = { x: home.x - 8, y: home.y - 122 }
  const head: Place = { x: home.x - 20, y: home.y - 78 }
  const meets: Place = { x: cue.at * BEAT_WIDTH + REACH, y: CHEST }
  const hits: Place = { x: MET_AT[index] * BEAT_WIDTH + 16, y: CHEST + 8 }
  const thrown = cue.at - 1.75
  const bonked = cue.at + 1

  const comeAt = (beat: number) =>
    overshoot(ramp(beat, cue.at - 5, cue.at - 4.1))
  const flyTo = (beat: number): Place => {
    if (beat < thrown) {
      return {
        x: hands.x,
        y: hands.y - 420 * (1 - comeAt(beat)) - 9 * pulse(beat),
      }
    }
    return beat < cue.at
      ? arc(hands, meets, ramp(beat, thrown, cue.at), 26)
      : arc(meets, hits, ramp(beat, cue.at, MET_AT[index]), 0)
  }
  const flyBack = (beat: number, hit: number): Place => {
    const struck: Place = { x: hit * BEAT_WIDTH + REACH, y: CHEST }
    const roof: Place = { x: mix(struck.x, home.x, 0.55), y: 60 }
    const turn = cue.at + 0.5
    if (beat < hit) return flyTo(beat)
    // Struck early or late, it still has to get to the spoon.
    const met = hit + MEETS
    if (beat < met) return arc(flyTo(hit), struck, ramp(beat, hit, met), 0)
    return beat < turn
      ? arc(struck, roof, ramp(beat, met, turn), 0)
      : arc(roof, head, ramp(beat, turn, bonked), 0)
  }

  return {
    container,
    draw({ beat, camera, palette, state }) {
      container.x = -camera
      const hit = answeredAt(state, index)
      const isBonked = hit !== null && beat >= bonked
      const away = smooth(ramp(beat, cue.at + 1.4, cue.at + 2.3))
      gondola.position.set(
        home.x,
        home.y - 420 * (1 - comeAt(beat)) - 520 * away,
      )
      const wobble = isBonked ? 0.32 * Math.exp(-1.3 * (beat - bonked)) : 0.03
      gondola.rotation = wobble * Math.sin((beat - cue.at) * Math.PI * 2)
      troll.look({
        at: { x: camera + RUNNER_X - home.x, y: 200 },
        open: isBonked ? 0.1 : 1,
        color: foeColor(palette, "near", 0.52),
        glow: palette.glow,
      })
      const throws = ramp(beat, thrown - 0.1, thrown + 0.2)
      troll.raise(mix(1, 0.1, throws))
      troll.container.y = 20 - 8 * pulse(beat) * (1 - throws)
      troll.say(isBonked ? 1.8 : 0.6 + 0.7 * throws)

      if (isBonked) missile.breakAt(head, beat - bonked)
      else if (hit !== null) {
        missile.draw(beat, (at) => flyBack(at, hit), (beat - hit) * 11)
      } else if (beat > MET_AT[index] && state.dodges[index]) {
        // Until then, it can still be struck.
        missile.breakAt(hits, beat - MET_AT[index])
      } else missile.draw(beat, flyTo, -5 * Math.max(0, beat - thrown))
    },
  }
}

/** From here on, the stones come one after the other. */
const FLURRY = 83 * 4

/**
 * The king spits his own halls at them, as he has nothing else left. What is struck
 * goes back to where it came from.
 */
const createBoulder = (cue: Cue, index: number): Obstacle => {
  const isFlurry = cue.at >= FLURRY
  const radius = isFlurry ? 56 : 74
  const stone = SPAT.indexOf(cue)
  const missile = createMissile(index, radius, true)
  const from = mouthAt(cue.at - FLIGHT)
  const meets: Place = {
    x: RUNNER_X + REACH + radius * 0.4,
    y: CHEST - radius * 0.2,
  }
  // Far away it is small, and hardly seems to move.
  const placeAt = (beat: number) => {
    const share = ramp(beat, cue.at - FLIGHT, cue.at) ** 1.7
    const late = Math.max(0, beat - cue.at) * BEAT_WIDTH
    const { x, y } = arc(from, meets, share, isFlurry ? 90 : 60)
    return { x: x - late, y, size: mix(0.16, 1, share) }
  }
  return {
    container: missile.container,
    draw({ beat, state }) {
      missile.container.visible = beat > cue.at - FLIGHT
      const hit = answeredAt(state, index)
      if (hit === null) {
        const met = MET_AT[index]
        if (beat < met || !state.dodges[index]) {
          missile.draw(beat, placeAt, -3 * (beat - cue.at))
        } else missile.breakAt(placeAt(met), beat - met)
        return
      }
      const back = backAt(hit)
      const target = hitAt(back, stone)
      if (beat >= back) {
        missile.breakAt(target, beat - back)
        return
      }
      const struck = placeAt(hit)
      const flyBack = (at: number) => {
        if (at < hit) return placeAt(at)
        const share = ramp(at, hit, back)
        return { ...arc(struck, target, share, 0), size: mix(1, 0.5, share) }
      }
      missile.draw(beat, flyBack, (beat - hit) * 16)
    },
  }
}

/** At the end, the floor of the whole hall falls away: his mouth is there. */
const createChasm = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const from = (MET_AT[index] + 0.15) * BEAT_WIDTH
  const to = (cue.until - 0.3) * BEAT_WIDTH
  const deep = FIELD.height + MARGIN
  const hole = new Graphics()
    .poly([
      ...cut(
        [
          { x: from, y: GROUND - 4 },
          { x: from + 36, y: deep },
        ],
        30,
        index,
      ),
      to - 36,
      deep,
      to,
      GROUND - 4,
    ])
    .fill(DARK)
  container.addChild(hole)
  return {
    container,
    draw({ camera }) {
      container.x = -camera
    },
  }
}

/** The other side of it, which is in front of the king. */
export const createBank = () => {
  const from = (CUES[CUES.length - 2].until - 0.3) * BEAT_WIDTH
  const deep = FIELD.height + MARGIN
  const cliff = cut(
    [
      { x: from + 40, y: deep },
      { x: from, y: GROUND },
    ],
    24,
    3,
  )
  const rock = new Graphics()
    .poly([...cliff, from + 9000, GROUND, from + 9000, deep])
    .fill(WHITE)
  const rim = new Graphics()
    .poly([
      from,
      GROUND,
      from + 9000,
      GROUND,
      from + 9000,
      GROUND + 9,
      from + 2,
      GROUND + 9,
    ])
    .fill(WHITE)
  // Out there it is spring, and nobody down in the mountain knew.
  const meadow = new Graphics()
  const until = from + 7000
  const turf = Array.from({ length: 110 }, (_, i) => ({
    x: from + 6 + i * 64,
    y: GROUND + (i % 2 === 0 ? 34 : 20) + 14 * scatter(i, 50),
  }))
  meadow
    .poly([
      from,
      GROUND - 2,
      until,
      GROUND - 2,
      until,
      GROUND + 30,
      ...turf.toReversed().flatMap(({ x, y }) => [x, y]),
    ])
    .fill(0x5fae5a)
  for (let i = 0; i < 260; i += 1) {
    const x = from + 20 + i * 26 + 18 * scatter(i, 51)
    const tall = 9 + 13 * scatter(i, 52)
    const lean = 9 * (scatter(i, 53) - 0.4)
    meadow.poly([x - 4, GROUND, x + lean, GROUND - tall, x + 4, GROUND])
  }
  meadow.fill(0x79c868)
  for (let i = 0; i < 90; i += 1) {
    const x = from + 60 + i * 76 + 40 * scatter(i, 54)
    const y = GROUND - 14 - 16 * scatter(i, 55)
    const color = [0xffffff, 0xffd84d, 0xff8fb0][i % 3]
    meadow
      .moveTo(x, GROUND)
      .lineTo(x + 2, y)
      .stroke({ width: 3, color: 0x4a9a50 })
    for (let petal = 0; petal < 5; petal += 1) {
      const angle = (petal / 5) * 2 * Math.PI
      meadow.circle(x + 2 + 5 * Math.cos(angle), y + 5 * Math.sin(angle), 4)
    }
    meadow
      .fill(color)
      .circle(x + 2, y, 3)
      .fill(0xf09a3c)
  }
  // Stones, and the rest of the cutlery
  for (let i = 0; i < 80; i += 1) {
    const x = from + 90 + i * 86
    const y = GROUND + 62 + 60 * scatter(i, 56)
    const long = 14 + 26 * scatter(i, 57)
    meadow.poly([x, y, x + long, y - 5, x + long + 9, y + 6, x + 6, y + 9])
  }
  meadow.fill({ color: 0xffffff, alpha: 0.13 })
  const container = new Container()
  container.addChild(rock, rim, meadow)
  return {
    container,
    /** `escape` is how far they got out into the light. */
    draw(
      camera: number,
      palette: ReturnType<typeof paletteAt>,
      escape: number,
    ) {
      container.x = -camera
      container.visible = from - camera < FIELD.width + MARGIN
      meadow.alpha = escape
      rock.tint = mixColors(palette.ground, palette.middle, 0.4 * (1 - escape))
      rim.tint = palette.rim
    },
  }
}

const LOOKS: Readonly<
  Record<Cue["kind"], ((cue: Cue, index: number) => Obstacle) | null>
> = {
  mouth: createMouth,
  sleeper: createSleeper,
  hand: createHand,
  roller: createRoller,
  chasm: createChasm,
  brow: createBrow,
  fist: createBrow,
  bats: createBats,
  fork: createFork,
  wall: createWall,
  pot: createThrower,
  boulder: createBoulder,
  // The last blow is for the king himself, who is there all the time.
  king: null,
}

/** What a cue looks like, or null if it is something of its own. */
export const createObstacle = (index: number): Obstacle | null =>
  LOOKS[CUES[index].kind]?.(CUES[index], index) ?? null
