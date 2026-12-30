import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import { FIRE_STEPS, type Player, isKnocked } from "../sim/player"
import { COLORS } from "./colors"
import { between, createSpring, smooth } from "./motion"

/** Drawn a little larger than they are to what hurts them. */
const SIZE = 1.15
const MIDDLE = 26
const CHEER_STEPS = 44
const CHEER_HEIGHT = 120
const SCARF_LENGTH = 7
const SCARF_LINK = 7

type Points = readonly Vector[]

/** A small miller with a long scarf, drawn anew in each frame. */
export const createPlayerLook = () => {
  const view = new Container()
  const scarf = new Graphics()
  const body = new Graphics()
  view.addChild(scarf, body)

  let links: Points = []
  let linksBefore: Points = []
  let stride = 0
  let strideBefore = 0
  /** Above 0 they are stretched, below it squashed. */
  const stretch = createSpring(0)
  const lean = createSpring(0)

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

  const neckOf = ({ x, y, facing }: Player): Vector => ({
    x: x - facing * 5 * SIZE,
    y: y - 33 * SIZE - cheer(cheered).lift,
  })

  return {
    view,
    onStep(before: Player, now: Player, hasWon: boolean) {
      if (hasWon) cheered += 1
      const way = now.x - before.x
      strideBefore = stride
      stride += Math.abs(way) * 0.055
      const isRunning = way !== 0 && now.isStanding
      stretch.goTo(now.isStanding ? 0 : Math.abs(now.fallSpeed) * 0.008, 0.25)
      if (now.isStanding && !before.isStanding) {
        stretch.set(-Math.min(0.3, before.fallSpeed * 0.018))
      } else if (now.fallSpeed < -15 && before.fallSpeed >= 0) {
        stretch.set(0.28)
      }
      lean.goTo(isRunning ? 0.16 : 0, 0.3)

      const neck = neckOf(now)
      if (links.length === 0) {
        links = Array.from({ length: SCARF_LENGTH }, (_, i) => ({
          x: neck.x - now.facing * i * SCARF_LINK,
          y: neck.y,
        }))
      }
      linksBefore = links
      const next: Vector[] = [neck]
      for (const [i, link] of links.entries()) {
        if (i === 0) continue
        const last = next[i - 1]
        const wave = Math.sin(stride * 3 + i) * (way === 0 ? 0.2 : 1.6)
        const x = link.x - last.x - now.facing * 0.8
        const y = link.y - last.y + 1.4 + wave
        const length = Math.hypot(x, y) || 1
        const part = Math.min(1, SCARF_LINK / length)
        next.push({ x: last.x + x * part, y: last.y + y * part })
      }
      links = next
    },
    draw(before: Player, now: Player, alpha: number, time: number) {
      const hasWon = cheered > 0
      const x = between(before.x, now.x, alpha)
      const y = between(before.y, now.y, alpha)
      view.visible = now.health > 0
      view.alpha = now.safe > 0 && time % 10 < 5 && !isKnocked(now) ? 0.4 : 1

      scarf.clear()
      const points = links.map((link, i) => ({
        x: between(linksBefore[i].x, link.x, alpha),
        y: between(linksBefore[i].y, link.y, alpha),
      }))
      if (points.length > 0) {
        for (const [color, width] of [
          [COLORS.outline, 13],
          [COLORS.playerLight, 7],
        ] as const) {
          scarf.moveTo(points[0].x, points[0].y)
          for (const point of points.slice(1)) scarf.lineTo(point.x, point.y)
          scarf.stroke({ color, width, cap: "round", join: "round" })
        }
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
      const isHurt = isKnocked(now)
      const isRunning = now.isStanding && now.x !== before.x && !isHurt
      const foot = (side: number): Vector => {
        if (isRunning) {
          const swing = phase * 2 + (side > 0 ? 0 : Math.PI)
          return {
            x: Math.sin(swing) * 13,
            y: -4 - Math.max(0, Math.cos(swing)) * 9,
          }
        }
        if (now.isStanding) return { x: side * (lift > 4 ? 4 : 7), y: -4 }
        return now.fallSpeed < 0
          ? { x: side > 0 ? 10 : -7, y: side > 0 ? -13 : -3 }
          : { x: side * 10, y: side > 0 ? -8 : -4 }
      }
      const feet = [foot(-1), foot(1)]
      const bob = isRunning ? Math.abs(Math.sin(phase * 2)) * 3 : 0
      const breath = isRunning ? 0 : Math.sin(time * 0.08) * 0.8
      const kick = Math.max(0, now.untilShot - FIRE_STEPS + 5) * 1.3
      const tilt = isHurt ? -0.4 : lean.at(alpha)
      /** Leaning moves what is higher further. */
      const at = (px: number, py: number): Vector => ({
        x: px - py * tilt,
        y: py - bob + breath,
      })

      const color = isHurt ? COLORS.white : COLORS.player
      const dark = isHurt ? COLORS.white : COLORS.playerDark
      body.clear()
      const drawAll = (grown: number, only?: string) => {
        const hip = at(0, -17)
        for (const { x: footX, y: footY } of feet) {
          body
            .moveTo(hip.x, hip.y)
            .lineTo(footX, footY)
            .lineTo(footX + 4, footY)
            .stroke({
              color: only ?? dark,
              width: 8 + grown * 2,
              cap: "round",
              join: "round",
            })
        }
        const chest = at(0, -25)
        body
          .roundRect(
            chest.x - 10 - grown,
            chest.y - 10 - grown,
            20 + 2 * grown,
            21 + 2 * grown,
            8,
          )
          .fill(only ?? color)
        const head = at(1, -43)
        body.circle(head.x, head.y, 12 + grown).fill(only ?? color)
        const hand = at(8 - kick, -27)
        if (hasWon) {
          // The gun goes up in the air.
          body
            .roundRect(
              hand.x - 2 - grown,
              hand.y - 38 - grown,
              9 + 2 * grown,
              30 + 2 * grown,
              3,
            )
            .fill(only ?? COLORS.playerLight)
          return head
        }
        body
          .roundRect(
            hand.x - 4 - grown,
            hand.y - 5 - grown,
            24 + 2 * grown,
            9 + 2 * grown,
            3,
          )
          .fill(only ?? COLORS.playerLight)
        return head
      }
      drawAll(3, COLORS.outline)
      const head = drawAll(0)
      const isBlinking = time % 170 < 6 || isHurt
      body
        .roundRect(head.x - 1, head.y - 5, 13, 9, 4)
        .fill(COLORS.outline)
        .rect(head.x + 5, head.y - 3, 4, isBlinking ? 1 : 5)
        .fill(COLORS.playerLight)
      if (now.untilShot > FIRE_STEPS - 3) {
        const end = at(30 - kick, -27)
        body.star(end.x + 6, end.y, 4, 14, 4, phase).fill(COLORS.white)
      }
    },
  }
}
