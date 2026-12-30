import { Container, Graphics, type GraphicsContext } from "pixi.js"
import type { Part } from "../sim/score"
import { DARK } from "./obstacle"
import { mixColors } from "./palette"
import { PART_COLORS } from "./playing"
import { clamp, jointBetween, mix } from "./shapes"

type Place = Readonly<{ x: number; y: number }>

const WOOD = 0xb8643a
const WOOD_DARK = 0x6e3524
const BRASS = 0xffc93d
const BRASS_LIGHT = 0xfff0a8
const SKIN_DRUM = 0xf6e6c8

/** Each has a build of their own: how tall they are, how wide, and their hat. */
const BUILDS: Readonly<
  Record<Part, Readonly<{ tall: number; wide: number; cap: number }>>
> = {
  bassoon: { tall: 92, wide: 23, cap: 0x3f6f8f },
  plucks: { tall: 68, wide: 29, cap: 0x8a3d6e },
  bows: { tall: 82, wide: 21, cap: 0x7a4aa8 },
  drums: { tall: 74, wide: 34, cap: 0x9a3b2f },
  horns: { tall: 78, wide: 31, cap: 0x2f7a63 },
  cymbal: { tall: 64, wide: 24, cap: 0x4a57a8 },
}

type Moment = Readonly<{
  /** Two steps of their feet are one. */
  stride: number
  /** How loud they play now, from 0 to 1, and how many notes they have played. */
  energy: number
  count: number
  /** From 0, when nobody may know what they carry, to 1, when they play it. */
  shows: number
  /** The colours of someone in the dark, and how much light falls on them. */
  shade: number
  light: number
}>

/**
 * One of the orchestra, on the march. While the runner is in the mountain, one only
 * sees that they carry something. Later on, one sees what it was.
 */
export const createMarcher = (part: Part) => {
  const graphics = new Graphics()
  const { tall, wide, cap } = BUILDS[part]
  const own = PART_COLORS[part]

  return {
    graphics,
    /** Draws them with their feet at 0, 0, on their way to the right. */
    draw({ stride, energy, count, shows, shade, light }: Moment) {
      graphics.clear()
      const isOpen = shows > 0.5
      const paint = (color: number) => mixColors(shade, color, light)
      const line = mixColors(mixColors(shade, DARK, 0.55), DARK, light)
      const skin = paint(mixColors(own, 0x8a7a68, 0.42))
      const skinDark = paint(mixColors(own, 0x3f3440, 0.6))
      const outline = { width: 5, color: line, join: "round" } as const

      const limb = (points: readonly Place[], width: number, color: number) => {
        for (const [extra, each] of [
          [6, line],
          [0, color],
        ]) {
          points.forEach(({ x, y }, i) =>
            i === 0 ? graphics.moveTo(x, y) : graphics.lineTo(x, y),
          )
          graphics.stroke({
            width: width + extra,
            color: each,
            cap: "round",
            join: "round",
          })
        }
      }

      const bounce = Math.abs(Math.sin(2 * Math.PI * stride))
      const hip = { x: 0, y: -24 - 5 * bounce }
      const foot = (phase: number): Place => {
        const turned = phase - Math.floor(phase)
        return turned < 0.5
          ? { x: 19 * (1 - 4 * turned), y: -4 }
          : {
              x: 19 * (4 * (turned - 0.5) - 1),
              y: -4 - 17 * Math.sin(Math.PI * (turned - 0.5) * 2),
            }
      }
      const leg = (phase: number, color: number) => {
        const at = foot(phase)
        limb([hip, jointBetween(hip, at, 14, 14, -1), at], 9, color)
        limb([at, { x: at.x + 11, y: at.y }], 9, color)
      }
      leg(stride + 0.5, skinDark)

      // Loud notes lift them off their heels.
      const top = hip.y - tall + 24 - 7 * energy
      const neck = top + 34
      const arm = (hand: Place, color: number, side: 1 | -1 = 1) => {
        const shoulder = { x: 4, y: neck + 14 }
        limb(
          [shoulder, jointBetween(shoulder, hand, 21, 21, side), hand],
          9,
          color,
        )
      }

      // What is behind them
      if (part === "drums" && !isOpen) {
        graphics
          .circle(-30, neck + 4, 33)
          .fill(paint(WOOD_DARK))
          .stroke(outline)
      }

      // The body, with a head that is a part of it
      graphics
        .moveTo(-wide * 0.9, hip.y + 8)
        .bezierCurveTo(-wide * 1.25, neck, -wide * 0.95, top, 2, top)
        .bezierCurveTo(
          wide * 1.05,
          top,
          wide * 0.95,
          neck,
          wide * 0.95,
          hip.y + 8,
        )
        .closePath()
        .fill(skin)
        .stroke(outline)
      // An ear, and a cap with a tip that swings
      const eyeY = top + 24
      graphics
        .poly([
          -wide * 0.5,
          eyeY - 4,
          -wide - 22,
          eyeY - 13 + 6 * bounce,
          -wide * 0.6,
          eyeY + 12,
        ])
        .fill(skin)
        .stroke({ ...outline, width: 4 })
        .moveTo(-wide * 0.95, top + 14)
        .quadraticCurveTo(
          -wide * 0.8,
          top - 26,
          -wide - 12,
          top - 10 + 9 * bounce,
        )
        .quadraticCurveTo(-2, top - 42, wide * 0.9, top + 12)
        .closePath()
        .fill(paint(cap))
        .stroke({ ...outline, width: 4 })
      leg(stride, skin)

      // The face
      const isLoud = energy > 0.25
      for (const x of [2, 17]) {
        if (isLoud && isOpen) {
          // With eyes closed, as they mean it
          graphics
            .moveTo(x - 5, eyeY + 2)
            .quadraticCurveTo(x, eyeY - 6, x + 6, eyeY + 2)
            .stroke({ width: 3.5, color: line, cap: "round" })
        } else {
          graphics
            .circle(x, eyeY, 6.5)
            .fill(mixColors(shade, 0xfff3d0, clamp(light + 0.35)))
            .circle(x + 2.5, eyeY, 3)
            .fill(line)
        }
      }
      const nose = { x: wide * 0.85, y: eyeY + 12 }
      graphics
        .ellipse(nose.x, nose.y, 11, 8.5)
        .fill(skinDark)
        .stroke({ ...outline, width: 4 })

      const mouth = { x: wide * 0.72, y: eyeY + 25 }
      const puffs = 6 * energy
      const chin = neck + 22

      if (!isOpen) {
        // A lantern in front, and something long, round or odd over the shoulder
        const hand = { x: wide + 10, y: chin - 4 - 3 * bounce }
        const wrap = paint(0x6a5a78)
        if (part === "bassoon")
          limb(
            [
              { x: 22, y: chin + 6 },
              { x: -44, y: top - 26 },
            ],
            17,
            wrap,
          )
        else if (part !== "drums") {
          const odd = { plucks: 25, bows: 17, horns: 24, cymbal: 20 }[part]
          graphics
            .ellipse(-28, neck - 2, odd, odd * 1.15)
            .fill(wrap)
            .stroke(outline)
          limb(
            [
              { x: -20, y: neck + 4 },
              { x: 10, y: chin + 8 },
            ],
            9,
            wrap,
          )
        }
        arm({ x: 8, y: chin + 4 }, skin)
        arm(hand, skin)
        const lamp = { x: hand.x + 4, y: hand.y + 16 }
        graphics
          .moveTo(hand.x, hand.y)
          .lineTo(lamp.x, lamp.y - 8)
          .stroke({ width: 3, color: line })
          .roundRect(lamp.x - 8, lamp.y - 9, 16, 20, 5)
          .fill(
            mixColors(shade, own, clamp(0.35 + 0.65 * light + 0.5 * energy)),
          )
          .stroke({ ...outline, width: 4 })
        return
      }

      switch (part) {
        case "bassoon": {
          const from = { x: mouth.x + 34, y: chin + 30 }
          const to = { x: mouth.x - 2, y: top - 52 }
          limb(
            [
              mouth,
              { x: mouth.x + 12, y: mouth.y - 3 },
              { x: mouth.x + 17, y: mouth.y + 10 },
            ],
            3.5,
            paint(BRASS),
          )
          limb([from, to], 13, paint(WOOD))
          for (const share of [0.15, 0.42, 0.68, 0.97]) {
            const x = mix(from.x, to.x, share)
            const y = mix(from.y, to.y, share)
            graphics.rect(x - 8.5, y - 3, 17, 6).fill(paint(BRASS))
          }
          graphics.circle(mouth.x - 6, mouth.y, 6 + puffs).fill(skin)
          arm(
            { x: mix(from.x, to.x, 0.52), y: mix(from.y, to.y, 0.52) },
            skinDark,
          )
          arm({ x: mix(from.x, to.x, 0.22), y: mix(from.y, to.y, 0.22) }, skin)
          break
        }
        case "plucks": {
          const body = { x: wide * 0.62, y: chin + 10 }
          limb([body, { x: body.x + 62, y: body.y - 40 }], 8, paint(WOOD_DARK))
          limb(
            [
              { x: body.x + 62, y: body.y - 40 },
              { x: body.x + 66, y: body.y - 54 },
            ],
            7,
            paint(WOOD_DARK),
          )
          graphics
            .ellipse(body.x, body.y, 27, 22)
            .fill(paint(WOOD))
            .stroke(outline)
            .circle(body.x + 5, body.y - 3, 7)
            .fill(line)
          const hum = energy * 3 * (count % 2 === 0 ? 1 : -1)
          for (const off of [-3, 2]) {
            graphics
              .moveTo(body.x - 14, body.y + 9 + off)
              .quadraticCurveTo(
                body.x + 22,
                body.y - 14 + off + hum * 2,
                body.x + 60,
                body.y - 39 + off,
              )
              .stroke({ width: 1.8, color: paint(BRASS_LIGHT) })
          }
          arm({ x: body.x + 42, y: body.y - 27 }, skinDark)
          arm({ x: body.x + 6 - 9 * energy, y: body.y + 1 + 15 * energy }, skin)
          break
        }
        case "bows": {
          const chinAt = { x: wide * 0.8, y: chin - 9 }
          const scroll = { x: chinAt.x + 50, y: chinAt.y - 10 }
          limb([chinAt, scroll], 6, paint(WOOD_DARK))
          graphics
            .ellipse(chinAt.x + 8, chinAt.y - 1, 17, 10)
            .fill(paint(WOOD))
            .stroke({ ...outline, width: 4 })
          arm({ x: scroll.x - 6, y: scroll.y + 3 }, skinDark)
          // Down with one note, and up with the next
          const drawn = (count % 2 === 0 ? 1 : -1) * (0.9 - 1.6 * energy)
          const middle = { x: chinAt.x + 17, y: chinAt.y - 5 }
          const way = { x: 0.5, y: 0.87 }
          const grip = {
            x: middle.x + way.x * (22 + 17 * drawn),
            y: middle.y + way.y * (22 + 17 * drawn),
          }
          const end = { x: grip.x - way.x * 66, y: grip.y - way.y * 66 }
          graphics
            .moveTo(grip.x, grip.y)
            .lineTo(end.x, end.y)
            .stroke({ width: 7, color: line, cap: "round" })
            .moveTo(grip.x, grip.y)
            .lineTo(end.x, end.y)
            .stroke({ width: 3, color: paint(SKIN_DRUM), cap: "round" })
          arm(grip, skin)
          break
        }
        case "drums": {
          const drum = { x: wide + 12, y: chin + 8 }
          graphics
            .ellipse(drum.x, drum.y, 27, 35)
            .fill(paint(0xb3402f))
            .stroke(outline)
            .ellipse(drum.x + 8, drum.y, 20, 32)
            .fill(paint(SKIN_DRUM))
            .stroke({ ...outline, width: 4 })
          if (isLoud) {
            graphics
              .ellipse(drum.x + 8, drum.y, 20 * energy, 30 * energy)
              .stroke({ width: 3, color: paint(own), alpha: 0.8 })
          }
          for (const side of [0, 1]) {
            const hits = count % 2 === side ? energy : 0
            const hand = {
              x: drum.x + 8 - 10 * side,
              y: top + 26 - 12 * side - 26 * (1 - hits) + 10,
            }
            const head = {
              x: hand.x + 24 - 6 * hits,
              y: hand.y - 14 + 36 * hits,
            }
            limb([hand, head], 3.5, paint(WOOD))
            graphics
              .circle(head.x, head.y, 8)
              .fill(paint(SKIN_DRUM))
              .stroke({ ...outline, width: 4 })
            arm(hand, side === 0 ? skin : skinDark, -1)
          }
          break
        }
        case "horns": {
          const coil = { x: wide + 9, y: chin + 6 }
          const bell = {
            x: coil.x + 32 + 5 * energy,
            y: coil.y - 34 - 6 * energy,
          }
          limb(
            [
              mouth,
              { x: mouth.x + 10, y: mouth.y + 6 },
              { x: coil.x, y: coil.y - 14 },
            ],
            5,
            paint(BRASS),
          )
          graphics
            .circle(coil.x, coil.y, 17)
            .stroke({ width: 15, color: line })
            .circle(coil.x, coil.y, 17)
            .stroke({ width: 8, color: paint(BRASS) })
          limb(
            [
              { x: coil.x + 14, y: coil.y - 10 },
              { x: coil.x + 22, y: coil.y - 24 },
            ],
            8,
            paint(BRASS),
          )
          const flare = 1 + 0.28 * energy
          graphics
            .poly([
              coil.x + 15,
              coil.y - 23,
              bell.x - 24 * flare,
              bell.y - 12 * flare,
              bell.x + 20 * flare,
              bell.y + 18 * flare,
              coil.x + 28,
              coil.y - 17,
            ])
            .fill(paint(BRASS))
            .stroke({ ...outline, width: 4 })
            .ellipse(bell.x - 2, bell.y + 3, 9 * flare, 9 * flare)
            .fill(paint(BRASS_LIGHT))
          graphics.circle(mouth.x - 7, mouth.y, 7 + 1.3 * puffs).fill(skin)
          arm({ x: coil.x - 2, y: coil.y + 8 }, skin)
          break
        }
        case "cymbal": {
          const apart = 7 + 25 * (1 - energy) ** 2
          const at = { x: wide + 17, y: neck + 4 - 16 * energy }
          for (const side of [1, -1]) {
            const x = at.x + side * apart * 0.8
            arm({ x: x + side * 4, y: at.y + 2 }, side === 1 ? skinDark : skin)
            graphics
              .ellipse(x, at.y, 9, 29)
              .fill(paint(BRASS))
              .stroke({ ...outline, width: 4 })
              .ellipse(x - side * 2, at.y, 3.5, 11)
              .fill(paint(BRASS_LIGHT))
          }
          if (energy > 0.45) {
            for (let i = 0; i < 5; i += 1) {
              const angle = -Math.PI * (0.15 + 0.175 * i)
              const [x, y] = [Math.cos(angle), Math.sin(angle)]
              graphics
                .moveTo(at.x + x * 38, at.y + y * 38)
                .lineTo(
                  at.x + x * (44 + 18 * energy),
                  at.y + y * (44 + 18 * energy),
                )
            }
            graphics.stroke({ width: 4, color: paint(0xffffff), cap: "round" })
          }
          break
        }
      }
    },
  }
}

/** In how many poses a whole step is drawn */
const POSES = 32

/**
 * One of the orchestra who still hides what they carry. They are small, and all of
 * them are there all the time, so that each pose is drawn only once: in white, to be
 * tinted like the dark they are in, and in colour, to be laid over it.
 */
export const createWalker = (part: Part) => {
  const container = new Container()
  const dark = new Graphics()
  const lit = new Graphics()
  container.addChild(dark, lit)
  const poses = new Map<string, GraphicsContext>()
  const poseOf = (pose: number, light: number) => {
    const key = `${pose} ${light}`
    const known = poses.get(key)
    if (known) return known
    const { graphics, draw } = createMarcher(part)
    draw({
      stride: pose / POSES,
      energy: 0,
      count: 0,
      shows: 0,
      shade: 0xffffff,
      light,
    })
    poses.set(key, graphics.context)
    return graphics.context
  }
  container.once("destroyed", () => {
    for (const pose of poses.values()) pose.destroy()
  })
  return {
    container,
    draw(stride: number, shade: number, light: number) {
      const pose = Math.floor((stride - Math.floor(stride)) * POSES)
      dark.context = poseOf(pose, 0)
      dark.tint = shade
      lit.context = poseOf(pose, 1)
      lit.alpha = light
    },
  }
}
