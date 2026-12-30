import { Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { BULLET_SPEED } from "../sim/bullets"
import { FLOOR, PLATFORMS } from "../sim/arena"
import {
  BOSS,
  BOUND_HEIGHT,
  boundMarks,
  isBounding,
  LANDED_STEPS,
  signSteps,
  type Boss,
} from "../sim/boss"
import type { State } from "../sim/rules"
import { columnMiddle, COLUMNS, HANGING, isMarked, STONE } from "../sim/stones"
import { WAVE, WAVE_SPEED } from "../sim/waves"
import { COLORS } from "./colors"
import { between, smooth } from "./motion"

const danger = (alpha: number) => ({ color: COLORS.danger, alpha })

/** A lit strip along the floor, with arrows the way it will roll. */
const drawLane = (signs: Graphics, boss: Boss, time: number, shown: number) => {
  const { facing } = boss
  // From its edge, so that its face stays clear.
  const x = boss.x + facing * BOSS.reach
  const end = facing > 0 ? FIELD.width : 0
  const length = Math.max(0, (end - x) * facing) * shown
  signs
    .rect(Math.min(x, x + facing * length), FLOOR, length, 10)
    .fill(danger(1))
    .rect(
      Math.min(x, x + facing * length),
      FLOOR - 2 * BOSS.reach,
      length,
      2 * BOSS.reach,
    )
    .fill(danger(0.17))
  const gap = 150
  for (let along = (time * 7) % gap; along < length - 30; along += gap) {
    const at = x + facing * along
    const y = FLOOR - BOSS.reach
    signs
      .moveTo(at - facing * 16, y - 26)
      .lineTo(at + facing * 10, y)
      .lineTo(at - facing * 16, y + 26)
      .stroke({ ...danger(0.75), width: 11, cap: "round", join: "round" })
  }
}

/** The bounds that it will make, until it has made them. */
const drawBounds = (signs: Graphics, boss: Boss, shown: number) => {
  const { x, facing } = boss
  const marks = boundMarks(boss)
  const length = marks[1] - marks[0]
  const top = FLOOR - BOSS.reach - BOUND_HEIGHT
  const isPast = (place: number) => (x - place) * facing > -1
  for (const mark of marks) {
    if (boss.act === "attack" && isPast(mark)) continue
    signs
      .moveTo(mark - length, FLOOR - BOSS.reach)
      .quadraticCurveTo(
        mark - length / 2,
        top - BOUND_HEIGHT,
        mark,
        FLOOR - BOSS.reach,
      )
      .stroke({ ...danger(0.55 * shown), width: 5, cap: "round" })
    drawMark(signs, mark, shown)
  }
  // The side platforms are in its way, too.
  for (const platform of PLATFORMS) {
    const end = platform.x + (facing > 0 ? platform.width : 0)
    if (platform.y < top - BOSS.reach || isPast(end)) continue
    signs.rect(platform.x, platform.y, platform.width, 6).fill(danger(shown))
  }
}

const drawMark = (signs: Graphics, x: number, shown: number) =>
  signs
    .rect(x - BOSS.reach, FLOOR, 2 * BOSS.reach, 10)
    .fill(danger(shown))
    .rect(
      x - BOSS.reach,
      FLOOR - 2 * BOSS.reach,
      2 * BOSS.reach,
      2 * BOSS.reach,
    )
    .fill(danger(0.22 * shown))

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
    .fill(danger(0.22 * shown))
    .rect(x - reach, FLOOR, 2 * reach, 10)
    .fill(danger(shown))
  const down = (time * 1.6) % 26
  for (const step of [0, 1]) {
    const y = FLOOR - 190 + step * 26 + down
    signs
      .moveTo(x - 20, y)
      .lineTo(x, y + 16)
      .lineTo(x + 20, y)
      .stroke({ ...danger(shown), width: 8, cap: "round", join: "round" })
  }
}

/** Each rock is turned another way. */
const turnOf = (x: number) => x * 0.7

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

/** A platform is no shelter: it is marked until the stone has gone through. */
const markPlatforms = (
  signs: Graphics,
  x: number,
  /** How far down the stone is. */
  down: number,
  shown: number,
) => {
  for (const platform of PLATFORMS) {
    const from = Math.max(platform.x, x - STONE.reach)
    const to = Math.min(platform.x + platform.width, x + STONE.reach)
    if (to <= from || down > platform.y) continue
    signs.rect(from, platform.y, to - from, 6).fill(danger(shown))
  }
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
      .fill(danger((0.2 + 0.07 * Math.sin(time * 0.5)) * shown))
      .rect(x - STONE.reach, FLOOR, width, 10)
      .fill(danger(shown))
    markPlatforms(signs, x, 0, shown)
    const shaken = Math.sin(time * 1.9 + column) * 3 * progress
    drawRock(
      signs,
      x + shaken,
      between(-STONE.reach - 10, HANGING, shown),
      turnOf(x),
    )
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
  const high = WAVE.reach * 2.4 + Math.sin(time * 0.9) * 4
  // What it leaves behind shows which way it runs.
  for (const [i, back] of [58, 92, 122].entries()) {
    const size = 24 - i * 6
    signs
      .poly([
        { x: x - way * (back + size), y: low },
        { x: x - way * (back - size * 0.4), y: low - size },
        { x: x - way * (back - size * 0.7), y: low },
      ])
      .fill(danger(0.75 - i * 0.2))
  }
  // A crest that breaks forwards.
  const crest = (grown: number) => [
    { x: x - way * (50 + grown), y: low },
    { x: x - way * (24 + grown), y: low - high * 0.5 - grown },
    { x: x + way * (24 + grown), y: low - high - grown },
    { x: x + way * (9 + grown), y: low - high * 0.55 },
    { x: x + way * (20 + grown), y: low },
  ]
  signs
    .poly(crest(4))
    .fill(COLORS.outline)
    .poly(crest(0))
    .fill(COLORS.danger)
    .poly([
      { x: x - way * 28, y: low },
      { x: x - way * 10, y: low - high * 0.45 },
      { x: x + way * 8, y: low - high * 0.62 },
      { x: x + way * 2, y: low - high * 0.35 },
      { x: x + way * 10, y: low },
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
        if (isBounding(boss)) {
          drawBounds(view, boss, isSign ? shown : 1)
        } else if (isSign && boss.attack === "roll") {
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
      if (boss.act === "enter" && boss.stepsLeft > LANDED_STEPS) {
        // Its shadow, which grows until it is there.
        const reach = BOSS.reach * (1 - (boss.stepsLeft - LANDED_STEPS) / 60)
        view
          .ellipse(boss.x, FLOOR + 5, reach * 1.2, 7)
          .fill({ color: COLORS.outline, alpha: 0.7 })
      }
      const isStill = before.stopped > 0
      for (const { x, y, wait } of now.stones) {
        const last = before.stones.find((each) => each.x === x && each.y < y)
        const from = isStill ? y : (last?.y ?? y)
        const at = between(from, y, alpha)
        view
          .rect(x - STONE.reach, FLOOR, 2 * STONE.reach, 10)
          .fill(COLORS.danger)
        markPlatforms(view, x, y, 1)
        const shaken = wait > 0 ? Math.sin(time * 1.9 + x) * 3 : 0
        drawRock(view, x + shaken, at, turnOf(x) + (at - HANGING) * 0.004)
      }
      for (const { x, y, direction } of now.waves) {
        const at = isStill ? x : x - direction * WAVE_SPEED * (1 - alpha)
        drawWave(view, at, y, direction, time)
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
