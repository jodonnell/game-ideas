import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import { FIELD } from "@/src/sim/field"
import { FLOOR } from "../sim/arena"
import { BOSS } from "../sim/boss"
import { COLORS } from "./colors"
import { between } from "./motion"

const PIECES = 9
const EYE_REACH = 27
const GRAVITY = 0.55

type Piece = {
  readonly shape: Graphics
  /** How far it reaches down to the floor. */
  readonly reach: number
  x: number
  y: number
  turn: number
  speedX: number
  speedY: number
  spin: number
  before: Readonly<{ x: number; y: number; turn: number }>
}

const drawPiece = (from: number, to: number) => {
  const middle = (from + to) / 2
  const at = (out: number, angle: number) => ({
    x: Math.cos(angle) * out - Math.cos(middle) * 45,
    y: Math.sin(angle) * out - Math.sin(middle) * 45,
  })
  return new Graphics()
    .poly([
      at(24, from + 0.1),
      at(BOSS.reach, from),
      at(BOSS.reach + 1, middle),
      at(BOSS.reach, to),
      at(30, to - 0.1),
    ])
    .fill(COLORS.stone)
    .stroke({ color: COLORS.outline, width: 6, join: "round" })
    .moveTo(at(34, middle).x, at(34, middle).y)
    .lineTo(at(58, middle + 0.12).x, at(58, middle + 0.12).y)
    .stroke({ color: COLORS.stoneDark, width: 5, cap: "round" })
}

/** What is left of the boss: pieces of stone, and an eye that rolls away. */
export const createPieces = () => {
  const view = new Container()
  const eye = new Graphics()
  const pupil = new Graphics()
  let pieces: Piece[] = []
  let age = 0

  return {
    view,
    breakUp({ x, y }: Vector) {
      const add = (shape: Graphics, reach: number, angle: number): Piece => {
        view.addChild(shape)
        const speed = 7 + Math.random() * 9
        const at = {
          x: x + Math.cos(angle) * 45,
          y: y + Math.sin(angle) * 45,
          turn: 0,
        }
        return {
          shape,
          reach,
          ...at,
          before: at,
          speedX: Math.cos(angle) * speed,
          speedY: Math.sin(angle) * speed - 7,
          spin: (Math.random() - 0.5) * 0.5,
        }
      }
      pieces = Array.from({ length: PIECES }, (_, i) => {
        const from = (i / PIECES) * Math.PI * 2
        const to = ((i + 1) / PIECES) * Math.PI * 2
        return add(drawPiece(from, to), 17, (from + to) / 2)
      })
      const ball = add(eye, EYE_REACH, -Math.PI / 2)
      // The eye goes the way where there is most room.
      ball.speedX = x < FIELD.width / 2 ? 5 : -5
      ball.speedY = -17
      ball.spin = ball.speedX / EYE_REACH
      pieces.push(ball)
      view.addChild(pupil)
    },
    step() {
      if (pieces.length === 0) return
      age += 1
      for (const piece of pieces) {
        piece.before = { x: piece.x, y: piece.y, turn: piece.turn }
        piece.x += piece.speedX
        piece.y += piece.speedY
        piece.turn += piece.spin
        piece.speedY += GRAVITY
        const { reach } = piece
        if (piece.x < reach || piece.x > FIELD.width - reach) {
          piece.x = Math.max(reach, Math.min(FIELD.width - reach, piece.x))
          piece.speedX *= -0.6
        }
        if (piece.y > FLOOR - reach) {
          piece.y = FLOOR - reach
          const isBall = piece.shape === eye
          piece.speedY *= Math.abs(piece.speedY) < 2 ? 0 : -0.45
          piece.speedX *= isBall ? 0.985 : 0.75
          piece.spin = isBall ? piece.speedX / reach : piece.spin * 0.6
        }
      }
    },
    draw(eyed: Vector, alpha: number) {
      for (const { shape, x, y, turn, before } of pieces) {
        shape.position.set(
          between(before.x, x, alpha),
          between(before.y, y, alpha),
        )
        shape.rotation = between(before.turn, turn, alpha)
      }
      if (pieces.length === 0) return
      // The eye looks at who did it, until it falls shut.
      const { x, y } = eye.position
      const shut = Math.max(0, Math.min(1, (age - 120) / 40))
      eye
        .clear()
        .circle(0, 0, EYE_REACH + 4)
        .fill(COLORS.outline)
        .circle(0, 0, EYE_REACH)
        .fill(COLORS.eye)
        .circle(-12, 14, 4)
        .fill(COLORS.dangerLight)
      const angle = Math.atan2(eyed.y - 26 - y, eyed.x - x)
      pupil.clear()
      pupil.position.set(x, y)
      pupil
        .circle(Math.cos(angle) * 11, Math.sin(angle) * 11, 11)
        .fill(COLORS.outline)
        .circle(Math.cos(angle) * 11 - 3, Math.sin(angle) * 11 - 4, 3)
        .fill(COLORS.white)
      if (shut > 0) {
        const half = Math.asin(1 - 2 * shut)
        pupil
          .arc(0, 0, EYE_REACH + 1, Math.PI + half, Math.PI * 2 - half)
          .fill(COLORS.stoneDark)
      }
    },
  }
}
