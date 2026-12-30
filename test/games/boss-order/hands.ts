import { BOSS, boundMarks, isBounding } from "@/src/games/boss-order/sim/boss"
import {
  columnMiddle,
  COLUMNS,
  isMarked,
} from "@/src/games/boss-order/sim/stones"
import type { State } from "@/src/games/boss-order/sim/rules"
import { FIELD } from "@/src/sim/field"
import { NO_INPUT, type GameInput } from "@/src/sim/input"

/** Close enough to where they want to be. */
const NEAR = 10

/** Where to be. They may jump over something, or hop, which is over sooner. */
type Wish = Readonly<{ x: number; jumps?: "high" | "low"; drops?: boolean }>

const nearest = (places: readonly number[], x: number) =>
  places.reduce((a, b) => (Math.abs(a - x) <= Math.abs(b - x) ? a : b))

const awayFrom = (from: number, x: number, distance: number) => {
  const places = [from - distance, from + distance].filter(
    (each) => each > NEAR * 2 && each < FIELD.width - NEAR * 2,
  )
  return nearest(places, x)
}

/** Where to be, by what can be seen on the screen, and whether to jump now. */
const wishFor = ({ player, boss, waves, stones }: State): Wish => {
  const { x } = player
  const wave = waves.find((each) => {
    const ahead = (x - each.x) * each.direction
    return ahead > 0 && ahead < 100 && player.y > each.y
  })
  const jumps = wave && "low"
  if (boss.act !== "rest" && boss.attack === "leap") {
    const from = boss.act === "sign" ? boss.x : boss.target
    return { x: awayFrom(from, x, BOSS.reach + 190), jumps }
  }
  if (jumps) return { x, jumps }
  if (isBounding(boss)) {
    const marks = boundMarks(boss)
    const half = (marks[1] - marks[0]) / 2
    return {
      x: nearest(
        marks.map((mark) => mark - half),
        x,
      ),
      drops: true,
    }
  }
  if (boss.act === "attack" && boss.attack === "roll") {
    const ahead = (x - boss.x) * boss.facing
    const isComing = ahead > 0
    return isComing
      ? { x: ahead < 310 ? boss.x : x, jumps: ahead < 300 ? "high" : undefined }
      : { x }
  }
  if (boss.attack === "stones" && (boss.act === "sign" || stones.length > 0)) {
    const free = Array.from({ length: COLUMNS }, (_, i) => i)
      .filter((column) => !isMarked(boss, column))
      .map(columnMiddle)
      .filter((middle) => Math.abs(middle - boss.x) > BOSS.reach + 25)
    return { x: nearest(free, x) }
  }
  const beside = Math.abs(x - boss.x)
  return {
    x: beside < BOSS.reach + 210 ? awayFrom(boss.x, x, BOSS.reach + 260) : x,
  }
}

/** Someone who plays well, and knows no more than what can be seen. */
export const goodHands = (state: State): GameInput => {
  const { player, boss } = state
  const wish = wishFor(state)
  const way = wish.x - player.x
  const isThere = Math.abs(way) < NEAR
  const toBoss = Math.sign(boss.x - player.x)
  const isTurned = player.facing !== toBoss
  const x = isThere ? (isTurned ? toBoss : 0) : Math.sign(way)
  const isJumping = player.isStanding ? !!wish.jumps : wish.jumps !== "low"
  return {
    ...NO_INPUT,
    move: { x, y: wish.drops ? 1 : 0 },
    primary: {
      isDown: isJumping,
      isPressed: player.isStanding && isJumping,
      isReleased: false,
    },
    use: { isDown: true, isPressed: false, isReleased: false },
  }
}
