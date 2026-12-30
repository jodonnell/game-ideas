import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import { FIELD } from "@/src/sim/field"
import { FLOOR } from "../sim/arena"
import { EYE } from "../sim/boss"
import { COLORS } from "./colors"
import { lidShape } from "./lid"
import { between } from "./motion"
import { DRAWN, GROWN } from "./stone"

const PIECES = 9
const BIT_REACH = 7 * GROWN
/** Its eye, before it is grown. */
const SEEN = EYE.reach / GROWN
/** Bits are gone after a while: a floor full of them looks dangerous. */
const BIT_STEPS = 100
const SLAB_REACH = 17 * GROWN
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
  /** How many steps until it is gone, or null if it stays. */
  left: number | null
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
      at(DRAWN, from),
      at(DRAWN + 1, middle),
      at(DRAWN, to),
      at(30, to - 0.1),
    ])
    .fill(COLORS.stone)
    .stroke({ color: COLORS.outline, width: 6, join: "round" })
    .moveTo(at(34, middle).x, at(34, middle).y)
    .lineTo(at(58, middle + 0.12).x, at(58, middle + 0.12).y)
    .stroke({ color: COLORS.stoneDark, width: 5, cap: "round" })
}

/** A bit of the rim. */
const drawBit = () => {
  const size = 9 + Math.random() * 4
  return new Graphics()
    .poly([
      { x: -size, y: -size * 0.3 },
      { x: -size * 0.2, y: -size },
      { x: size, y: -size * 0.5 },
      { x: size * 0.7, y: size * 0.7 },
      { x: -size * 0.6, y: size * 0.8 },
    ])
    .fill(COLORS.stoneDark)
}

type Flight = Readonly<{ speedX: number; speedY: number; spin: number }>

/** What breaks off the boss: bits, and in the end all of it, and its eye. */
export const createPieces = () => {
  const view = new Container()
  const eye = new Graphics()
  const pupil = new Graphics()
  let pieces: Piece[] = []
  /** How long ago the boss broke, if it did. */
  let age: number | null = null

  const add = (
    shape: Graphics,
    reach: number,
    from: Vector,
    flight: Flight,
  ) => {
    shape.scale.set(shape.scale.x * GROWN)
    view.addChild(shape)
    const at = { x: from.x, y: from.y, turn: 0 }
    const left = age === null ? BIT_STEPS : null
    pieces.push({ shape, reach, ...at, ...flight, left, before: at })
  }

  return {
    view,
    breakOff(from: Vector, direction: 1 | -1, size: "small" | "large") {
      const isLarge = size === "large"
      // Without an outline: only what hurts looks solid.
      const shape = drawBit()
      if (isLarge) shape.scale.set(1.9)
      add(shape, isLarge ? SLAB_REACH : BIT_REACH, from, {
        speedX: -direction * (3 + Math.random() * 5),
        speedY: -7 - Math.random() * 5,
        spin: (Math.random() - 0.5) * 0.6,
      })
    },
    /** All that lies on the floor hops, as something heavy comes down. */
    shakeUp() {
      for (const piece of pieces) {
        if (piece.y < FLOOR - piece.reach - 1) continue
        piece.speedY = -3 - Math.random() * 5
        piece.speedX = (Math.random() - 0.5) * 3
        piece.spin = (Math.random() - 0.5) * 0.3
      }
    },
    breakUp({ x, y }: Vector) {
      age = 0
      for (let i = 0; i < PIECES; i += 1) {
        const from = (i / PIECES) * Math.PI * 2
        const to = ((i + 1) / PIECES) * Math.PI * 2
        const angle = (from + to) / 2
        const speed = 7 + Math.random() * 9
        const at = {
          x: x + Math.cos(angle) * 45 * GROWN,
          y: y + Math.sin(angle) * 45 * GROWN,
        }
        add(drawPiece(from, to), SLAB_REACH, at, {
          speedX: Math.cos(angle) * speed,
          speedY: Math.sin(angle) * speed - 7,
          spin: (Math.random() - 0.5) * 0.5,
        })
      }
      // The eye goes the way where there is most room.
      const speedX = x < FIELD.width / 2 ? 5 : -5
      const spin = speedX / EYE.reach
      add(eye, EYE.reach, { x, y: y - 45 }, { speedX, speedY: -17, spin })
      pupil.scale.set(GROWN)
      view.addChild(pupil)
    },
    /** Nothing comes to lie on the player. */
    step(player: Vector) {
      if (age !== null) age += 1
      for (const piece of pieces) {
        if (piece.left === null) continue
        piece.left -= 1
        piece.shape.alpha = Math.min(1, piece.left / 40)
        if (piece.left === 0) piece.shape.destroy()
      }
      pieces = pieces.filter(({ left }) => left !== 0)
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
          const away = piece.x - player.x
          if (!isBall && Math.abs(away) < 46 && player.y === FLOOR) {
            piece.x += away < 0 ? -3 : 3
          }
          piece.speedY *= Math.abs(piece.speedY) < 2 ? 0 : -0.45
          piece.speedX *= isBall ? 0.985 : 0.75
          // What only lies there is dim: nothing on the floor is a danger.
          if (age === null) piece.shape.tint = COLORS.floorTop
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
      if (age === null) return
      // The eye looks at who did it, until it falls shut.
      const { x, y } = eye.position
      const shut = Math.max(0, Math.min(1, (age - 95) / 30))
      eye
        .clear()
        .circle(0, 0, SEEN + 4)
        .fill(COLORS.outline)
        .circle(0, 0, SEEN)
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
        pupil
          .poly(lidShape({ x: 0, y: 0 }, SEEN + 1, shut, 0))
          .fill(COLORS.stoneLight)
          .stroke({ color: COLORS.outline, width: 4, join: "round" })
      }
      if (shut === 1) {
        // Closed for good, with a line where the lids meet.
        pupil
          .moveTo(-19, 6)
          .quadraticCurveTo(0, 18, 19, 6)
          .stroke({ color: COLORS.outline, width: 5, cap: "round" })
      }
    },
  }
}
