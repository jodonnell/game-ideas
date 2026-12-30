import { Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { BULLET_SPEED } from "../sim/bullets"
import { FLOOR } from "../sim/arena"
import { BOSS, signSteps, type Boss } from "../sim/boss"
import type { State } from "../sim/rules"
import { columnMiddle, COLUMNS, isMarked, STONE } from "../sim/stones"
import { WAVE } from "../sim/waves"
import { COLORS } from "./colors"
import { between, smooth } from "./motion"

const danger = (alpha: number) => ({ color: COLORS.danger, alpha })

/** Arrows along the floor, the way it will roll. */
const drawLane = (signs: Graphics, boss: Boss, time: number, shown: number) => {
  const end = boss.facing > 0 ? FIELD.width : 0
  const length = Math.abs(end - boss.x)
  for (let i = 0; i < length / 56; i += 1) {
    const along = ((i * 56 + time * 5) % length) + 20
    if (along < BOSS.reach * 0.6) continue
    const x = boss.x + boss.facing * along
    const y = FLOOR + 22
    signs
      .moveTo(x - boss.facing * 9, y - 11)
      .lineTo(x + boss.facing * 5, y)
      .lineTo(x - boss.facing * 9, y + 11)
      .stroke({ ...danger(shown), width: 7, cap: "round", join: "round" })
  }
}

/** Where it will come down. */
const drawTarget = (
  signs: Graphics,
  x: number,
  time: number,
  shown: number,
) => {
  const reach = BOSS.reach
  signs
    .poly([
      { x: x - reach, y: FLOOR },
      { x: x + reach, y: FLOOR },
      { x: x + reach * 0.72, y: 0 },
      { x: x - reach * 0.72, y: 0 },
    ])
    .fill(danger(0.13 * shown))
    .rect(x - reach, FLOOR, 2 * reach, 10)
    .fill(danger(shown))
  const down = (time * 1.6) % 26
  for (const step of [0, 1]) {
    const y = FLOOR - 74 + step * 26 + down
    signs
      .moveTo(x - 20, y)
      .lineTo(x, y + 16)
      .lineTo(x + 20, y)
      .stroke({ ...danger(shown), width: 8, cap: "round", join: "round" })
  }
}

const drawRock = (signs: Graphics, x: number, y: number, turn: number) => {
  const corners = [1, 0.86, 1, 0.9, 1.02, 0.84, 1, 0.92]
  const shape = (grown: number) =>
    corners.map((far, i) => {
      const angle = (i / corners.length) * Math.PI * 2 + turn
      const out = STONE.reach * far + grown
      return { x: x + Math.cos(angle) * out, y: y + Math.sin(angle) * out }
    })
  signs
    .poly(shape(5))
    .fill(COLORS.danger)
    .poly(shape(0))
    .fill(COLORS.stoneDark)
    .poly(shape(-12).map((each) => ({ x: each.x - 4, y: each.y - 6 })))
    .fill(COLORS.stone)
}

/** The columns that stones will fall in, and the stones as they come loose. */
const drawColumns = (
  signs: Graphics,
  boss: Boss,
  time: number,
  progress: number,
) => {
  const shown = smooth(progress * 4)
  for (let column = 0; column < COLUMNS; column += 1) {
    if (!isMarked(boss, column)) continue
    const x = columnMiddle(column)
    const width = STONE.reach * 2
    signs
      .rect(x - STONE.reach, 0, width, FLOOR)
      .fill(danger((0.1 + 0.08 * Math.sin(time * 0.5)) * shown))
      .rect(x - STONE.reach, FLOOR, width, 10)
      .fill(danger(shown))
    const shaken = Math.sin(time * 1.9 + column) * 3 * progress
    drawRock(signs, x + shaken, between(-STONE.reach - 10, -8, shown), column)
  }
}

const drawWave = (
  signs: Graphics,
  x: number,
  y: number,
  way: number,
  time: number,
) => {
  const low = y + WAVE.reach
  const high = WAVE.reach * 2.3 + Math.sin(time * 0.9) * 4
  signs
    .poly([
      { x: x - way * 62, y: low },
      { x: x - way * 26, y: low - high * 0.45 },
      { x: x + way * 10, y: low - high },
      { x: x + way * 4, y: low - high * 0.55 },
      { x: x + way * 22, y: low },
    ])
    .fill(COLORS.danger)
    .poly([
      { x: x - way * 34, y: low },
      { x: x - way * 6, y: low - high * 0.42 },
      { x: x + way * 12, y: low },
    ])
    .fill(COLORS.dangerLight)
}

/** All that hurts or is about to, but for the boss itself. */
export const createSigns = () => {
  const view = new Graphics()
  return {
    view,
    draw(before: State, now: State, alpha: number, time: number) {
      const { boss } = now
      view.clear()
      if (boss.health > 0 && now.player.health > 0) {
        const isSign = boss.act === "sign"
        const progress = 1 - boss.stepsLeft / signSteps(boss)
        const shown = smooth(progress * 5)
        if (isSign && boss.attack === "roll") {
          drawLane(view, boss, time, shown)
        }
        if (isSign && boss.attack === "stones") {
          drawColumns(view, boss, time, progress)
        }
        if (boss.attack === "leap" && boss.act !== "rest") {
          const from =
            before.boss.act === "sign" ? before.boss.target : boss.target
          drawTarget(
            view,
            between(from, boss.target, alpha),
            time,
            isSign ? shown : 1,
          )
        }
      }
      const isStill = before.stopped > 0
      for (const { x, y } of now.stones) {
        const last = before.stones.find((each) => each.x === x && each.y < y)
        const from = isStill ? y : (last?.y ?? y)
        const at = between(from, y, alpha)
        drawRock(view, x, at, x + at * 0.004)
      }
      for (const { x, y, direction } of now.waves) {
        const last = before.waves.find(
          (each) =>
            each.direction === direction &&
            (x - each.x) * direction >= 0 &&
            Math.abs(x - each.x) < 20,
        )
        drawWave(view, between(last?.x ?? x, x, alpha), y, direction, time)
      }
      for (const { x, y, direction } of now.bullets) {
        const at = isStill ? x : x - direction * BULLET_SPEED * (1 - alpha)
        view
          .roundRect(at - 15, y - 5, 30, 10, 5)
          .fill(COLORS.player)
          .roundRect(at - 11 + direction * 3, y - 2.5, 22, 5, 2.5)
          .fill(COLORS.white)
      }
    },
  }
}
