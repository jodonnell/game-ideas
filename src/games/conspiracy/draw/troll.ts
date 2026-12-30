import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import { clamp, cut, scatter } from "./shapes"

const WHITE = 0xffffff
const SHADE = 0xc6c6d2
const DARK = 0x100a16

type Look = Readonly<{
  /** What it looks at, seen from the troll. */
  at: Vector
  /** How wide its eyes are open, from 0 to 1. */
  open: number
  color: number
  glow: number
}>

/** Someone from the mountain. No two are the same. */
export const createTroll = (salt: number) => {
  const wide = 40 + 22 * scatter(salt, 1)
  const tall = 78 + 40 * scatter(salt, 2)
  const eyeY = -tall * 0.72
  const container = new Container()
  const body = new Graphics()

  const ear = (side: 1 | -1) =>
    body.poly([
      side * wide * 0.55,
      eyeY + 14,
      side * (wide + 22 + 16 * scatter(salt, 3)),
      eyeY - 16,
      side * wide * 0.7,
      eyeY - 14,
    ])
  ear(-1)
  ear(1)
  body.fill(WHITE)
  body
    .poly(
      cut(
        [
          { x: -wide, y: 40 },
          { x: -wide * 0.95, y: -tall * 0.4 },
          { x: -wide * 0.6, y: -tall * 0.92 },
          { x: 0, y: -tall },
          { x: wide * 0.6, y: -tall * 0.92 },
          { x: wide * 0.95, y: -tall * 0.4 },
          { x: wide, y: 40 },
        ],
        9,
        salt,
      ),
    )
    .fill(WHITE)
  // A few hairs, or a horn
  if (scatter(salt, 4) > 0.45) {
    for (let i = -2; i <= 2; i += 1) {
      const x = i * 6
      body.poly([x - 4, -tall + 8, x + i * 5, -tall - 26, x + 4, -tall + 8])
    }
  } else {
    body.poly([-18, -tall + 10, -34, -tall - 24, -2, -tall + 4])
    body.poly([18, -tall + 10, 34, -tall - 24, 2, -tall + 4])
  }
  body.fill(WHITE)

  const nose = new Graphics()
    .ellipse(-6, 0, 13 + 9 * scatter(salt, 5), 15 + 6 * scatter(salt, 6))
    .fill(SHADE)
  nose.y = eyeY + 20
  const mouth = new Graphics()
    .poly([-24, 0, 20, -3, 16, 9, -18, 11])
    .fill(DARK)
    .poly([-14, 0, -6, 0, -10, 8])
    .poly([6, -2, 13, -2, 9, 6])
    .fill(WHITE)
  mouth.y = eyeY + 42

  const eyes = [-1, 1].map((side) => {
    const eye = new Container()
    const ball = new Graphics().circle(0, 0, 11).fill(WHITE)
    const pupil = new Graphics().circle(0, 0, 5).fill(DARK)
    eye.addChild(ball, pupil)
    eye.position.set(side * 15 - 4, eyeY)
    return { eye, ball, pupil }
  })
  const arms = [-1, 1].map((side) => {
    const arm = new Graphics()
      .moveTo(0, 0)
      .quadraticCurveTo(side * 30, 10, side * 24, -40)
      .stroke({ width: 17, color: WHITE, cap: "round" })
      .circle(side * 24, -46, 14)
      .fill(WHITE)
    arm.position.set(side * wide * 0.8, -tall * 0.32)
    return arm
  })
  container.addChild(...arms, body, mouth, nose, ...eyes.map(({ eye }) => eye))

  return {
    container,
    height: tall,
    look({ at, open, color, glow }: Look) {
      const away = Math.hypot(at.x, at.y) || 1
      for (const { eye, ball, pupil } of eyes) {
        eye.scale.y = clamp(open, 0.06, 1.25)
        ball.tint = glow
        pupil.position.set((at.x / away) * 5, (at.y / away) * 5)
      }
      for (const part of [body, nose, ...arms]) part.tint = color
    },
    /** Turns both arms, from hanging down at 0 to held up at 1. */
    raise(share: number) {
      arms[0].rotation = -1.9 * (1 - share)
      arms[1].rotation = 1.9 * (1 - share)
    },
    say(share: number) {
      mouth.scale.y = share
    },
  }
}
