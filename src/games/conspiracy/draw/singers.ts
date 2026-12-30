import { Container, Graphics } from "pixi.js"
import type { Kind } from "../sim/course"
import { drawBat } from "./bats"
import { DARK, OUTLINE } from "./obstacle"
import { mixColors } from "./palette"
import { DANGER, POTS } from "./place"
import { clamp, cut, mix, scatter } from "./shapes"

type Place = Readonly<{ x: number; y: number }>

/** Each in a colour of their own, now that there is light. */
const COLORS: Readonly<Record<Kind, number>> = {
  mouth: 0x3fb8a0,
  sleeper: 0x86c45f,
  hand: 0x5f9df0,
  roller: 0xffa23f,
  chasm: 0x3fb8a0,
  brow: 0x9d7bea,
  fist: 0xee6f97,
  bats: 0xa56bea,
  fork: 0xc8d2ee,
  wall: 0xf07f58,
  pot: 0xd9b04a,
  boulder: 0xb58ad6,
  king: 0xe8574a,
}
const TONGUE = 0xf0566a
const GOLD = 0xffcf3f

type Moment = Readonly<{
  /** From 0, when they sleep in the dark, to 1. */
  awake: number
  /** How loud they sing now, from 0 to 1. */
  sings: number
  laughs: boolean
  /** Where the runner is, seen from them: from -1 on the left to 1. */
  look: number
  /** What they look like without any light */
  night: number
  time: number
}>

/** Someone who came at the runner. It turns out that they can sing. */
export const createSinger = (kind: Kind, salt: number) => {
  const container = new Container()
  const graphics = new Graphics()
  container.addChild(graphics)

  return {
    container,
    /** They stand on 0, 0, and are about 150 high. */
    draw({ awake, sings, laughs, look, night, time }: Moment) {
      graphics.clear()
      const light = 0.12 + 0.88 * awake
      const paint = (color: number) => mixColors(night, color, light)
      const own = paint(mixColors(COLORS[kind], 0xffffff, 0.22 * sings))
      const shade = paint(mixColors(COLORS[kind], 0x2a1540, 0.35))
      const line = { width: OUTLINE, color: DARK, join: "round" } as const
      const thin = { ...line, width: 4 }
      const shakes = laughs ? 4 * Math.sin(time * 0.75) : 0

      const eye = (x: number, y: number, size: number) => {
        if (awake < 0.5 || sings > 0.35 || laughs) {
          // Closed: in their sleep, or as it is so beautiful
          const up = awake < 0.5 ? 1 : -1
          graphics
            .moveTo(x - size, y - up * size * 0.2)
            .quadraticCurveTo(x, y + up * size, x + size, y - up * size * 0.2)
            .stroke({ width: size * 0.42, color: DARK, cap: "round" })
          return
        }
        graphics
          .circle(x, y, size)
          .fill(0xfff6dc)
          .stroke({ width: size * 0.3, color: DARK })
          .circle(x + look * size * 0.42, y, size * 0.45)
          .fill(DARK)
      }
      const mouth = (x: number, y: number, wide: number) => {
        if (laughs && awake >= 0.5) {
          graphics
            .moveTo(x - wide, y - wide * 0.3)
            .lineTo(x + wide, y - wide * 0.3)
            .quadraticCurveTo(
              x + wide * 0.8,
              y + wide * 1.1 + shakes,
              x,
              y + wide * 1.1 + shakes,
            )
            .quadraticCurveTo(
              x - wide * 0.8,
              y + wide * 1.1 + shakes,
              x - wide,
              y - wide * 0.3,
            )
            .fill(DARK)
            .ellipse(x, y + wide * 0.72 + shakes, wide * 0.5, wide * 0.24)
            .fill(paint(TONGUE))
          return
        }
        if (sings < 0.06) {
          graphics
            .moveTo(x - wide * 0.7, y - 2)
            .quadraticCurveTo(
              x,
              y + wide * (awake < 0.5 ? 0.1 : 0.5),
              x + wide * 0.7,
              y - 2,
            )
            .stroke({ width: 5, color: DARK, cap: "round" })
          return
        }
        const open = 0.2 + 0.85 * sings
        graphics
          .ellipse(
            x,
            y + wide * 0.2 * open,
            wide * mix(0.85, 0.68, sings),
            wide * open,
          )
          .fill(DARK)
          .ellipse(x, y + wide * 0.72 * open, wide * 0.42, wide * 0.3 * open)
          .fill(paint(TONGUE))
      }
      const limb = (points: readonly Place[], width: number, color: number) => {
        for (const [extra, each] of [
          [2 * OUTLINE - 2, DARK],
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
      /** Arms that go up with the loud notes */
      const arms = (wide: number, y: number) => {
        for (const side of [-1, 1]) {
          const lifts = laughs ? 0 : sings
          limb(
            [
              { x: side * wide * 0.8, y },
              { x: side * (wide + 18), y: y + mix(16, -14, lifts) },
              {
                x: side * (wide + mix(8, 34, lifts)),
                y: y + mix(32, -52, lifts),
              },
            ],
            15,
            shade,
          )
        }
      }

      switch (kind) {
        case "mouth":
        case "chasm": {
          // All of it is mouth.
          const open = laughs
            ? 0.75 + 0.1 * Math.sin(time * 0.75)
            : 0.12 + 0.88 * sings
          const top = -58 - 74 * open * awake
          graphics
            .moveTo(-82, 14)
            .bezierCurveTo(-96, top - 26, 96, top - 26, 82, 14)
            .closePath()
            .fill(own)
            .stroke(line)
            .moveTo(-60, -10)
            .bezierCurveTo(-64, top + 2, 64, top + 2, 60, -10)
            .quadraticCurveTo(0, 14, -60, -10)
            .fill(DARK)
            .ellipse(0, -9, 34, 5 + 9 * open)
            .fill(paint(TONGUE))
          for (let i = -2; i <= 2; i += 1) {
            const y = top + 13 + 5 * i * i
            graphics.poly([i * 20 - 9, y, i * 20 + 9, y, i * 20, y + 17])
          }
          graphics.fill(paint(DANGER))
          eye(-20, top - 14, 14)
          eye(20, top - 17, 14)
          break
        }
        case "sleeper": {
          arms(48, -74)
          graphics
            .moveTo(-56, 14)
            .bezierCurveTo(-70, -96, 70, -96, 56, 14)
            .closePath()
            .fill(own)
            .stroke(line)
            .moveTo(-52, -30)
            .quadraticCurveTo(0, -10, 52, -30)
            .lineTo(56, 14)
            .lineTo(-56, 14)
            .closePath()
            .fill(paint(0xc2577c))
            .stroke(thin)
            .poly([-34, -116, -72, -128, -36, -98])
            .poly([34, -116, 72, -128, 36, -98])
            .fill(own)
            .stroke(thin)
            .ellipse(0, -108, 41, 37)
            .fill(own)
            .stroke(line)
            .ellipse(0, -103, 13, 11)
            .fill(shade)
            .stroke(thin)
          // He was the only one who slept, and now he doesn't.
          eye(-18, -120, 10)
          eye(18, -120, 10)
          mouth(0, -86, 15)
          if (awake < 0.5) {
            const large = 10 + 6 * Math.sin(time * 0.05)
            graphics
              .circle(8, -118 - large, large)
              .fill({ color: 0xffffff, alpha: 0.2 })
              .stroke({ width: 3, color: 0xffffff, alpha: 0.5 })
          }
          break
        }
        case "hand": {
          // It keeps the time.
          const beats = 0.22 * Math.sin(time * 0.1) + 0.3 * sings
          limb(
            [
              { x: 0, y: 10 },
              { x: 0, y: -44 },
            ],
            38,
            shade,
          )
          for (let i = 0; i < 4; i += 1) {
            const lean = (i - 1.5) * 0.26 * (0.7 + 0.6 * sings) + beats * 0.4
            const root = { x: (i - 1.5) * 24, y: -92 }
            const long = [44, 56, 57, 46][i] * (0.55 + 0.45 * awake)
            limb(
              [
                root,
                {
                  x: root.x + Math.sin(lean) * long,
                  y: root.y - Math.cos(lean) * long,
                },
              ],
              19,
              own,
            )
          }
          limb(
            [
              { x: -38, y: -60 },
              { x: -66, y: -76 - 26 * sings },
            ],
            19,
            own,
          )
          graphics.ellipse(0, -72, 48, 39).fill(own).stroke(line)
          eye(-16, -80, 11)
          eye(16, -80, 11)
          mouth(0, -56, 14)
          break
        }
        case "roller": {
          const y = -58 - 26 * sings
          for (let i = 0; i < 10; i += 1) {
            const angle = (i / 10) * 2 * Math.PI + time * 0.012
            const at = (far: number, off: number): Place => ({
              x: Math.cos(angle + off) * far,
              y: y + Math.sin(angle + off) * far,
            })
            const [a, b, c] = [at(50, -0.2), at(74, 0), at(50, 0.2)]
            graphics
              .poly([a.x, a.y, b.x, b.y, c.x, c.y])
              .fill(paint(DANGER))
              .stroke(thin)
          }
          graphics.circle(0, y, 55).fill(own).stroke(line)
          eye(-19, y - 14, 14)
          eye(19, y - 14, 14)
          mouth(0, y + 14, 22)
          break
        }
        case "brow":
        case "fist": {
          const tall = kind === "brow" ? 156 : 118
          const wide = kind === "brow" ? 50 : 60
          arms(wide, -62)
          graphics
            .poly(
              cut(
                [
                  { x: -wide, y: 14 },
                  { x: -wide * 0.92, y: -tall * 0.6 },
                  { x: -wide * 0.7, y: -tall },
                  { x: wide * 0.72, y: -tall * 0.97 },
                  { x: wide * 0.95, y: -tall * 0.55 },
                  { x: wide, y: 14 },
                ],
                7,
                salt,
                34,
              ),
            )
            .fill(own)
            .stroke(line)
          if (kind === "fist") {
            for (let i = 0; i < 4; i += 1) {
              graphics
                .roundRect(-58 + i * 29, -tall - 6, 28, 44, 12)
                .fill(own)
                .stroke(thin)
            }
          }
          const eyeY = -tall * (kind === "brow" ? 0.7 : 0.5)
          eye(-20, eyeY, 13)
          eye(20, eyeY, 13)
          // The brows that were so angry
          const up = 9 * sings + (laughs ? 6 : 0)
          for (const side of [-1, 1]) {
            graphics
              .moveTo(side * 6, eyeY - 21 - up)
              .lineTo(side * 38, eyeY - 21 - up * 0.3)
          }
          graphics.stroke({ width: 11, color: DARK, cap: "round" })
          graphics
            .ellipse(0, eyeY + 20, 15, 11)
            .fill(shade)
            .stroke(thin)
          mouth(0, eyeY + 45, 19)
          break
        }
        case "bats": {
          for (let i = 0; i < 5; i += 1) {
            const sway = Math.sin(time * 0.06 + i * 1.9)
            const x = [-58, 54, 0, -30, 36][i]
            const y =
              [-54, -62, -104, -142, -150][i] - 9 * sway - 14 * sings * (i % 2)
            const flap = awake < 0.5 ? 0.9 : Math.sin(time * 0.28 + i * 1.3)
            const size = 27 + 6 * scatter(salt, i)
            drawBat(graphics, x, y, size, flap, i % 2 === 0 ? own : shade)
            if (sings > 0.06) {
              graphics
                .ellipse(
                  x,
                  y + size * 0.3,
                  size * 0.2,
                  size * (0.1 + 0.25 * sings),
                )
                .fill(DARK)
            }
          }
          break
        }
        case "fork": {
          const lean = 0.09 * Math.sin(time * 0.08)
          const at = (x: number, y: number): [number, number] => [
            x - y * lean,
            y,
          ]
          for (const side of [-1.5, -0.5, 0.5, 1.5]) {
            graphics
              .poly([
                ...at(side * 25 - 9, -108),
                ...at(side * 26 - 4, -172 - 10 * sings),
                ...at(side * 26 + 4, -172 - 10 * sings),
                ...at(side * 25 + 9, -108),
              ])
              .fill(paint(DANGER))
              .stroke(thin)
          }
          limb(
            [
              { x: 0, y: 12 },
              { x: 0 + 50 * lean, y: -50 },
            ],
            23,
            shade,
          )
          graphics
            .poly([
              ...at(-52, -118),
              ...at(52, -118),
              ...at(44, -62),
              ...at(14, -34),
              ...at(-14, -34),
              ...at(-44, -62),
            ])
            .fill(own)
            .stroke(line)
          eye(...at(-17, -94), 11)
          eye(...at(17, -94), 11)
          mouth(...at(0, -68), 14)
          break
        }
        case "wall": {
          // The stones hop, from below to above.
          for (let row = 0; row < 4; row += 1) {
            for (const side of [-1, 1]) {
              const hop = row * 7 * sings
              graphics
                .rect(side < 0 ? -56 : 0, -38 - row * 38 - hop, 56, 38)
                .fill((row + (side > 0 ? 1 : 0)) % 2 === 0 ? own : shade)
                .stroke(thin)
            }
          }
          const lift = 21 * sings
          eye(-24, -128 - lift, 14)
          eye(24, -128 - lift, 14)
          mouth(0, -92 - 0.8 * lift, 20)
          break
        }
        case "pot": {
          arms(40, -52)
          graphics
            .moveTo(-46, 14)
            .bezierCurveTo(-54, -112, 54, -112, 46, 14)
            .closePath()
            .fill(own)
            .stroke(line)
            .poly([-34, -66, -78, -84, -38, -46])
            .poly([34, -66, 78, -84, 38, -46])
            .fill(own)
            .stroke(thin)
          // What was struck back is a hat now.
          const y = -86 - 18 * sings
          const pot = paint(POTS[salt % POTS.length])
          graphics
            .moveTo(-37, y)
            .bezierCurveTo(-54, y - 62, 54, y - 62, 37, y)
            .closePath()
            .fill(pot)
            .stroke(line)
            .roundRect(-44, y - 8, 88, 14, 7)
            .fill(pot)
            .stroke(thin)
          eye(-16, -62, 11)
          eye(16, -62, 11)
          graphics.ellipse(0, -48, 13, 11).fill(shade).stroke(thin)
          mouth(0, -28, 16)
          break
        }
        case "boulder": {
          const y = -57 - 16 * sings
          const around = Array.from({ length: 9 }, (_, i) => {
            const angle = (i / 9) * 2 * Math.PI
            const far = 62 * (0.9 + 0.2 * scatter(salt, i))
            return { x: Math.cos(angle) * far, y: y + Math.sin(angle) * far }
          })
          graphics
            .poly(cut(around, 4, salt, 60))
            .fill(own)
            .stroke(line)
          eye(-22, y - 13, 14)
          eye(22, y - 13, 14)
          mouth(0, y + 20, 22)
          break
        }
        case "king": {
          // As large as he can be, if all the others are to be seen too
          graphics
            .poly([
              -46, -140, -56, -196, -26, -168, 0, -210, 26, -168, 56, -196, 48,
              -138,
            ])
            .fill(paint(GOLD))
            .stroke(line)
            .poly(
              cut(
                [
                  { x: -84, y: 14 },
                  { x: -72, y: -84 },
                  { x: -52, y: -146 },
                  { x: 54, y: -144 },
                  { x: 74, y: -80 },
                  { x: 86, y: 14 },
                ],
                9,
                4,
                30,
              ),
            )
            .fill(own)
            .stroke(line)
          graphics.ellipse(-28, -97, 27, 22).fill(paint(0x7a3aa0))
          eye(-28, -98, 13)
          eye(28, -98, 16)
          const up = 12 * sings
          graphics
            .moveTo(-54, -124 - up)
            .lineTo(-8, -122 - 0.5 * up)
            .moveTo(54, -124 - up)
            .lineTo(8, -122 - 0.5 * up)
            .stroke({ width: 14, color: DARK, cap: "round" })
            .poly([-10, -98, -21, -60, 20, -58, 10, -98])
            .fill(shade)
            .stroke(thin)
          mouth(0, -36, 28)
          // They made it up, but one can see that there was something.
          for (const turn of [-0.6, 0.9]) {
            const [x, y] = [30 * Math.cos(turn), 30 * Math.sin(turn)]
            graphics.moveTo(38 - x, -52 - y).lineTo(38 + x, -52 + y)
          }
          graphics.stroke({ width: 15, color: DARK })
          for (const turn of [-0.6, 0.9]) {
            const [x, y] = [27 * Math.cos(turn), 27 * Math.sin(turn)]
            graphics.moveTo(38 - x, -52 - y).lineTo(38 + x, -52 + y)
          }
          graphics.stroke({ width: 9, color: paint(0xffe3c4) })
          break
        }
      }

      // Tears, but not of sorrow
      if (laughs && awake > 0.5) {
        for (let i = 0; i < 4; i += 1) {
          const age = (time * 0.03 + i / 4) % 1
          const side = i % 2 === 0 ? -1 : 1
          graphics
            .circle(
              side * (34 + 46 * age),
              -112 - 60 * age * (1 - age) * 4 + 50 * age,
              5,
            )
            .fill({ color: 0xbfeaff, alpha: clamp(2 - 2 * age) })
        }
      }
      graphics.x = shakes * 0.5
    },
  }
}
