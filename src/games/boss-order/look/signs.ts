import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import { BULLET_SPEED } from "../sim/bullets"
import { FLOOR, PLATFORMS } from "../sim/arena"
import {
  BOSS,
  BOUND_HEIGHT,
  crouch,
  boundMarks,
  isBounding,
  LEAP_HEIGHT,
  signSteps,
  type Boss,
} from "../sim/boss"
import type { Player } from "../sim/player"
import type { State } from "../sim/rules"
import { columnMiddle, COLUMNS, HANGING, isMarked, STONE } from "../sim/stones"
import { WAVE, WAVE_SPEED } from "../sim/waves"
import { COLORS } from "./colors"
import { between, smooth } from "./motion"

const PLAYER_MIDDLE = 28

const danger = (alpha: number) => ({ color: COLORS.danger, alpha })

/** A lit strip along the floor, with arrows the way it will roll. */
const drawLane = (
  signs: Graphics,
  { facing }: Boss,
  middle: number,
  time: number,
  shown: number,
) => {
  // From its edge, so that its face stays clear.
  const x = middle + facing * BOSS.reach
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

/** The outline of all that the boss passes through, between two places. */
const sweep = (path: readonly Vector[], from: number, to: number) => {
  const top: Vector[] = []
  const bottom: Vector[] = []
  const count = Math.ceil(Math.max(0, to - from) / 10)
  for (let i = 0; i <= count; i += 1) {
    const x = between(from, to, i / Math.max(1, count))
    const near = path
      .filter((each) => Math.abs(each.x - x) < BOSS.reach)
      .map(({ x: middle, y }) => ({
        y,
        half: Math.sqrt(BOSS.reach ** 2 - (middle - x) ** 2),
      }))
    if (near.length === 0) continue
    top.push({ x, y: Math.min(...near.map(({ y, half }) => y - half)) })
    bottom.push({ x, y: Math.max(...near.map(({ y, half }) => y + half)) })
  }
  return [...top, ...bottom.toReversed()]
}

/** The bounds that it will make, until it has made them. */
const drawBounds = (signs: Graphics, boss: Boss, shown: number) => {
  const marks = boundMarks(boss)
  const length = marks[1] - marks[0]
  const isPast = (place: number) => (boss.x - place) * boss.facing > -1
  const left = boss.act === "attack" ? marks.filter((x) => !isPast(x)) : marks
  // All that it passes through, as wide as it is: what is under it is free.
  const path = left.flatMap((mark) =>
    Array.from({ length: 21 }, (_, i) => ({
      x: mark - length * (1 - i / 20),
      y: FLOOR - BOSS.reach - (BOUND_HEIGHT * 4 * i * (20 - i)) / 400,
    })),
  )
  signs
    .poly(sweep(path, 0, FIELD.width))
    .fill(danger(0.16 * shown))
    .stroke({ ...danger(0.85 * shown), width: 4, join: "round" })
  for (const mark of left) {
    signs.rect(mark - BOSS.reach, FLOOR, 2 * BOSS.reach, 10).fill(danger(shown))
  }
}

/** The way it will fly there, up to the column in which it comes down. */
const drawFlight = (signs: Graphics, boss: Boss, to: number, shown: number) => {
  const path = Array.from({ length: 41 }, (_, i) => {
    const left = i / 40
    const up = LEAP_HEIGHT * (1 - left ** 2)
    return { x: between(to, boss.x, left), y: FLOOR - BOSS.reach - up }
  })
  const isRight = to > boss.x
  const from = isRight ? boss.x - BOSS.reach : to + BOSS.reach
  const until = isRight ? to - BOSS.reach : boss.x + BOSS.reach
  signs
    .poly(sweep(path, from, until))
    .fill(danger(0.18 * shown))
    .stroke({ ...danger(0.85 * shown), width: 4, join: "round" })
}

/** Low along the floor, both ways: flames will run there once it is down. */
const drawOutwards = (
  signs: Graphics,
  x: number,
  time: number,
  shown: number,
) => {
  const gap = 84
  const high = 2 * WAVE.reach
  for (const way of [-1, 1]) {
    const edge = x + way * BOSS.reach
    const length = Math.max(0, way > 0 ? FIELD.width - edge : edge)
    const left = way > 0 ? edge : edge - length
    signs.rect(left, FLOOR - high, length, high).fill(danger(0.16 * shown))
    signs.rect(left, FLOOR, length, 5).fill(danger(0.6 * shown))
    for (let along = (time * 5) % gap; along < length - 12; along += gap) {
      const at = edge + way * along
      signs
        .moveTo(at - way * 7, FLOOR - high + 6)
        .lineTo(at + way * 6, FLOOR - high / 2)
        .lineTo(at - way * 7, FLOOR - 6)
        .stroke({ ...danger(shown), width: 7, cap: "round", join: "round" })
    }
  }
}

/** Where it will come down. It is faint while that still follows the player. */
const drawTarget = (
  signs: Graphics,
  x: number,
  time: number,
  shown: number,
  isFixed: boolean,
) => {
  const reach = BOSS.reach
  // Once it is in the air, they will soon come.
  drawOutwards(signs, x, time, (isFixed ? 1 : 0.5) * shown)
  signs
    .rect(x - reach, 0, 2 * reach, FLOOR)
    .fill(danger((isFixed ? 0.42 : 0.2) * shown))
    .rect(x - reach, FLOOR, 2 * reach, 10)
    .fill(danger((isFixed ? 1 : 0.6) * shown))
  if (isFixed) return
  const down = (time * 1.6) % 26
  for (const step of [0, 1]) {
    const y = FLOOR - 340 + step * 26 + down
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
  // It lights up the floor round it.
  for (const reach of [84, 70, 56, 42]) {
    signs.circle(x, low - 14, reach).fill(danger(0.09))
  }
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

/** What comes later is fainter while a flame is close to the player. */
const besideFlames = ({ waves, player }: State) => {
  const nearest = Math.min(...waves.map(({ x }) => Math.abs(x - player.x)))
  return 0.4 + 0.6 * smooth((nearest - 90) / 260)
}

/** Its rim burns as the player comes too close: to touch it always hurts. */
const drawRim = (signs: Graphics, boss: Boss, at: Vector, player: Player) => {
  const away = Math.hypot(player.x - at.x, player.y - PLAYER_MIDDLE - at.y)
  const near = 1 - smooth((away - BOSS.reach - 34) / 80)
  // It is wider and lower as it crouches.
  const down = crouch(boss)
  const high = BOSS.reach * (1 - down)
  signs
    .ellipse(at.x, at.y + BOSS.reach - high, BOSS.reach * (1 + down), high)
    .stroke({ ...danger(near), width: 26 })
}

/** Points up at a player who has jumped out of the picture. */
const drawAbove = (
  signs: Graphics,
  before: Player,
  now: Player,
  alpha: number,
) => {
  if (now.y > 30 || now.health === 0) return
  const x = between(before.x, now.x, alpha)
  signs
    .poly([x - 20, 44, x, 16, x + 20, 44])
    .fill(COLORS.player)
    .stroke({ color: COLORS.outline, width: 6, join: "round" })
}

/** All that hurts or is about to, but for the boss itself. */
export const createSigns = () => {
  const coming = new Graphics()
  const present = new Graphics()
  /** Where it is or gets dangerous. It is seen behind the boss. */
  const warnings = new Container()
  warnings.addChild(coming, present)
  const view = new Graphics()
  return {
    warnings,
    view,
    draw(before: State, now: State, alpha: number, time: number) {
      const { boss } = now
      view.clear()
      coming.clear()
      present.clear()
      coming.alpha = besideFlames(now)
      const x = between(before.boss.x, boss.x, alpha)
      if (boss.health > 0 && now.player.health > 0) {
        const isSign = boss.act === "sign"
        const signs = isSign ? coming : present
        const progress = 1 - boss.stepsLeft / signSteps(boss)
        const shown = smooth(progress * 5)
        if (isBounding(boss)) {
          drawBounds(signs, boss, isSign ? shown : 1)
        } else if (boss.act !== "rest" && boss.attack === "roll") {
          drawLane(signs, boss, x, time, isSign ? shown : 1)
        }
        if (isSign && boss.attack === "stones") {
          drawColumns(signs, boss, time, progress)
        }
        if (boss.attack === "leap" && boss.act !== "rest") {
          const from =
            before.boss.act === "sign" ? before.boss.target : boss.target
          const target = between(from, boss.target, alpha)
          if (isSign) drawFlight(signs, boss, target, shown)
          drawTarget(signs, target, time, isSign ? shown : 1, !isSign)
        }
      }
      if (boss.health > 0) {
        // Its shadow, which is small and faint while it is high up.
        const y = between(before.boss.y, boss.y, alpha)
        const near = Math.max(0.15, 1 - (FLOOR - BOSS.reach - y) / 600)
        present
          .ellipse(x, FLOOR + 5, BOSS.reach * 1.15 * near, 10 * near)
          .fill({ color: COLORS.outline, alpha: 0.7 * near })
      }
      if (boss.health > 0 && now.player.health > 0) {
        const y = between(before.boss.y, boss.y, alpha)
        drawRim(present, boss, { x, y }, now.player)
      }
      for (const { x, y, wait } of now.stones) {
        const from = before.stones.find((each) => each.x === x)?.y ?? y
        const at = between(from, y, alpha)
        present
          .rect(x - STONE.reach, FLOOR, 2 * STONE.reach, 10)
          .fill(COLORS.danger)
        const top = Math.max(0, at)
        present
          .rect(x - STONE.reach, top, 2 * STONE.reach, FLOOR - top)
          .fill(danger(0.24))
        markPlatforms(present, x, y, 1)
        const shaken = wait > 0 ? Math.sin(time * 1.9 + x) * 3 : 0
        drawRock(view, x + shaken, at, turnOf(x) + (at - HANGING) * 0.004)
      }
      drawAbove(view, before.player, now.player, alpha)
      for (const { x, y, direction } of now.waves) {
        const at = x - direction * WAVE_SPEED * (1 - alpha)
        drawWave(view, at, y, direction, time)
      }
      for (const { x, y, direction } of now.bullets) {
        const at = x - direction * BULLET_SPEED * (1 - alpha)
        view
          .roundRect(at - 15, y - 5, 30, 10, 5)
          .fill(COLORS.player)
          .roundRect(at - 11 + direction * 3, y - 2.5, 22, 5, 2.5)
          .fill(COLORS.white)
      }
    },
  }
}
