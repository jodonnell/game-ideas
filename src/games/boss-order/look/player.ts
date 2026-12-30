import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import {
  FIRE_STEPS,
  hasJumped,
  hasLanded,
  isKnocked,
  SAFE_STEPS,
  type Player,
} from "../sim/player"
import { COLORS } from "./colors"
import { between, createSpring, smooth } from "./motion"

/** Drawn larger than what of them can be hurt. */
const SIZE = 1.42
const MIDDLE = 28
/** For so many steps one sees that they are not safe for much longer. */
const WARNED_STEPS = 28
const CHEER_STEPS = 44
const CAP_STEPS = 95
const CHEER_HEIGHT = 120
/** The tail of their cap. */
const TAIL = { links: 7, link: 9 } as const

/** A small miller in a long nightcap, drawn anew in each frame. */
export const createPlayerLook = () => {
  const view = new Container()
  const tail = new Graphics()
  const body = new Graphics()
  /** All that is left of them once they are beaten. */
  const cap = new Graphics()
    .poly([-26, 0, -14, -26, 4, -36, 28, -22, 40, -2, 32, 2, 20, -12, 24, 0])
    .fill(COLORS.playerLight)
    .stroke({ color: COLORS.outline, width: 6, join: "round" })
    .circle(38, 2, 10)
    .fill(COLORS.playerLight)
    .stroke({ color: COLORS.outline, width: 5 })
    .roundRect(-31, -5, 58, 11, 5)
    .fill(COLORS.white)
    .stroke({ color: COLORS.outline, width: 5 })
  cap.visible = false
  view.addChild(tail, body, cap)
  /** For how many steps they have been beaten. */
  let fallen = 0
  /** It is thrown up, sails down from side to side, and lies there. */
  const drawCap = (x: number, y: number, steps: number) => {
    const left = Math.max(0, 1 - steps / CAP_STEPS)
    const swing = Math.sin(steps * 0.1) * left
    const height = 210 * left * Math.min(1, steps / 14)
    cap.visible = true
    cap.position.set(x + swing * 60, y - 6 - height)
    cap.rotation = swing * 0.6
  }

  let links: readonly Vector[] = []
  let linksBefore: readonly Vector[] = []
  let stride = 0
  let strideBefore = 0
  /** Above 0 they are stretched, below it squashed. */
  const stretch = createSpring(0)
  const lean = createSpring(0)
  /** How far the gun hangs down, once it wasn't used for a while. */
  const lowered = createSpring(0)
  let sinceShot = 0
  let isRunning = false
  /** Which way they ran in the last step, or 0. */
  let ranTo = 0
  /** For how many steps they have cheered, once they have won. */
  let cheered = 0
  const cheer = (steps: number) => {
    // One high jump, heels over head, and then small ones.
    const high = Math.max(0, Math.min(1, steps / CHEER_STEPS))
    const small = high === 1 ? Math.abs(Math.sin(steps * 0.16)) * 16 : 0
    return {
      lift: 4 * CHEER_HEIGHT * high * (1 - high) + small,
      turn: smooth(high) * Math.PI * 2,
    }
  }

  /** Where the tail begins, at the top of the cap. */
  const topOf = ({ x, y, facing }: Player): Vector => {
    const { lift, turn } = cheer(cheered)
    const across = facing * (lean.at(1) * 52 - 5) * SIZE
    const up = (58 * (1 + stretch.at(1)) - MIDDLE) * SIZE
    const angle = -facing * turn
    return {
      x: x + across * Math.cos(angle) + up * Math.sin(angle),
      y:
        y -
        lift -
        MIDDLE * SIZE +
        across * Math.sin(angle) -
        up * Math.cos(angle),
    }
  }

  return {
    view,
    onStep(before: Player, now: Player, hasWon: boolean) {
      if (hasWon) cheered += 1
      if (now.health === 0) fallen += 1
      const way = now.x - before.x
      strideBefore = stride
      stride += Math.abs(way) * 0.045
      isRunning = way !== 0 && now.isStanding && !isKnocked(now)
      stretch.goTo(now.isStanding ? 0 : Math.abs(now.fallSpeed) * 0.008, 0.25)
      if (hasLanded(before, now)) {
        stretch.set(-Math.min(0.4, before.fallSpeed * 0.022))
      } else if (hasJumped(before, now)) {
        stretch.set(0.36)
      }
      lean.goTo(isRunning ? 0.24 : way !== 0 ? 0.1 : 0, 0.3)
      const runsTo = isRunning ? Math.sign(way) : 0
      // Heels first: their feet are there at once, and the rest comes after.
      if (ranTo !== 0 && now.isStanding && runsTo !== ranTo) {
        lean.set(runsTo === 0 ? -0.2 : -0.34)
      }
      ranTo = runsTo
      sinceShot = now.untilShot > 0 ? 0 : sinceShot + 1
      const isIdle = sinceShot > 40
      lowered.goTo(isIdle ? 0.6 : 0, isIdle ? 0.12 : 0.6)

      const top = topOf(now)
      if (links.length === 0) {
        links = Array.from({ length: TAIL.links }, (_, i) => ({
          x: top.x - now.facing * i * TAIL.link,
          y: top.y,
        }))
      }
      linksBefore = links
      const next: Vector[] = [top]
      for (const [i, link] of links.entries()) {
        if (i === 0) continue
        const last = next[i - 1]
        const wave = Math.sin(stride * 3 + i) * (way === 0 ? 0.2 : 1.6)
        const x = link.x - last.x - now.facing * 1.1
        const y = link.y - last.y + 1.9 + wave
        const length = Math.hypot(x, y) || 1
        const part = Math.min(1, TAIL.link / length)
        next.push({ x: last.x + x * part, y: last.y + y * part })
      }
      links = next
    },
    draw(before: Player, now: Player, alpha: number, time: number) {
      const hasWon = cheered > 0
      const isHurt = isKnocked(now)
      const x = between(before.x, now.x, alpha)
      const y = between(before.y, now.y, alpha)
      body.visible = now.health > 0
      tail.visible = body.visible
      if (now.health === 0) drawCap(x, y, fallen + alpha)
      const isSafe = now.safe > 0 && now.health > 0 && !isHurt
      // They flicker faster just before something can hurt them again.
      const flicker = now.safe < WARNED_STEPS ? 4 : 10
      view.alpha = isSafe && time % flicker < flicker / 2 ? 0.4 : 1
      const isStruck = now.safe > SAFE_STEPS - 3
      const own = (color: string) => (isStruck ? COLORS.white : color)

      tail.clear()
      const points = links.map((link, i) => ({
        x: between(linksBefore[i].x, link.x, alpha),
        y: between(linksBefore[i].y, link.y, alpha),
      }))
      for (const [grown, color] of [
        [4, COLORS.outline],
        [0, own(COLORS.playerLight)],
      ] as const) {
        // Thinner and thinner, with a bobble at its end.
        points.slice(1).forEach((point, i) => {
          tail
            .moveTo(points[i].x, points[i].y)
            .lineTo(point.x, point.y)
            .stroke({ color, width: 17 - i * 1.8 + grown * 2, cap: "round" })
        })
        const end = points.at(-1)
        if (end) tail.circle(end.x, end.y, 8 + grown).fill(color)
      }

      const stretched = stretch.at(alpha)
      const { lift, turn } = cheer(cheered - 1 + alpha)
      body.position.set(x, y - lift - (turn > 0 ? MIDDLE * SIZE : 0))
      body.pivot.y = turn > 0 ? -MIDDLE : 0
      body.rotation = -now.facing * turn
      body.scale.set(
        now.facing * SIZE * (1 - stretched),
        SIZE * (1 + stretched),
      )
      const phase = between(strideBefore, stride, alpha)
      const foot = (side: number): Vector => {
        if (isRunning) {
          const swing = phase * 2 + (side > 0 ? 0 : Math.PI)
          return {
            x: Math.sin(swing) * 17,
            y: -5 - Math.max(0, Math.cos(swing)) * 12,
          }
        }
        if (now.isStanding) return { x: side * (lift > 4 ? 4 : 9), y: -5 }
        // Knees up at the top of a jump.
        if (Math.abs(now.fallSpeed) < 5) return { x: side * 9 + 3, y: -15 }
        return now.fallSpeed < 0
          ? { x: side > 0 ? 12 : -10, y: side > 0 ? -17 : -2 }
          : { x: side * 13, y: side > 0 ? -10 : -5 }
      }
      const feet = [foot(-1), foot(1)]
      const bob = isRunning ? Math.abs(Math.sin(phase * 2)) * 4 : 0
      const breath = now.isStanding ? Math.sin(time * 0.09) * 1.2 : 0
      const kick = Math.max(0, now.untilShot - FIRE_STEPS + 5) * 1.8
      const tilt = isHurt ? -0.45 : lean.at(alpha)
      /** Leaning moves what is higher further. */
      const at = (px: number, py: number): Vector => ({
        x: px - py * tilt,
        y: py - bob + breath,
      })
      const hand = at(4 - kick, -26)
      const angle = hasWon ? -Math.PI / 2 : lowered.at(alpha)
      /** A point of the gun, from the hand on. */
      const onGun = (along: number, across: number): Vector => ({
        x: hand.x + Math.cos(angle) * along - Math.sin(angle) * across,
        y: hand.y + Math.sin(angle) * along + Math.cos(angle) * across,
      })

      body.clear()
      const drawAll = (outline: boolean) => {
        const finish = (color: string) => {
          body.fill(outline ? COLORS.outline : own(color))
          if (!outline) return
          body.stroke({ color: COLORS.outline, width: 6, join: "round" })
        }
        const hip = at(0, -16)
        for (const { x: footX, y: footY } of feet) {
          body
            .moveTo(hip.x, hip.y)
            .lineTo(footX, footY)
            .stroke({
              color: outline ? COLORS.outline : own(COLORS.playerDark),
              width: outline ? 14 : 8,
              cap: "round",
            })
          // Boots that are much too large.
          body.roundRect(footX - 6, footY - 5, 17, 10, 4)
          finish(COLORS.playerDark)
        }
        // A coat that is wide at the bottom.
        body.poly([at(-7, -36), at(8, -36), at(14, -12), at(-14, -12)])
        finish(COLORS.player)
        const head = at(2, -43)
        body.circle(head.x, head.y, 14)
        finish(COLORS.player)
        // The cap, down to a thick rim.
        body.poly([at(-13, -48), at(-9, -61), at(-2, -65), at(16, -50)])
        finish(COLORS.playerLight)
        // A gun with a mouth like a funnel.
        body.poly([
          onGun(-8, -4),
          onGun(16, -4),
          onGun(27, -9),
          onGun(27, 9),
          onGun(16, 5),
          onGun(-8, 6),
        ])
        finish(COLORS.playerLight)
      }
      drawAll(true)
      drawAll(false)

      const rim = [at(-14, -49), at(17, -51)] as const
      body
        .moveTo(rim[0].x, rim[0].y)
        .lineTo(rim[1].x, rim[1].y)
        .stroke({ color: COLORS.white, width: 6, cap: "round" })
      // The dark between cap and collar, with two bright eyes in it.
      const face = at(7, -40)
      body.roundRect(face.x - 10, face.y - 7, 20, 14, 7).fill(COLORS.outline)
      const isBlinking = time % 170 < 6 || isHurt
      const isAiming = now.untilShot > 0
      const tall = isBlinking ? 1.5 : isAiming ? 6 : 10
      for (const side of [-4, 4]) {
        body
          .roundRect(face.x + side - 2.5, face.y - tall / 2, 5, tall, 2.5)
          .fill(COLORS.white)
      }
      const band = [onGun(8, -4), onGun(8, 5)] as const
      body
        .moveTo(band[0].x, band[0].y)
        .lineTo(band[1].x, band[1].y)
        .stroke({ color: COLORS.playerDark, width: 4 })
      if (now.untilShot > FIRE_STEPS - 3) {
        const end = onGun(40, 0)
        body.star(end.x, end.y, 4, 13, 5, phase).fill(COLORS.white)
      }
    },
  }
}
