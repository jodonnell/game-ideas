import type { GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { betweenWalls, FLOOR, PLATFORMS } from "./arena"

export const PLAYER = { width: 36, height: 52 } as const

const RUN_SPEED = 400 / STEPS_PER_SECOND
/** Added to the falling speed in each step. */
const GRAVITY = 3000 / STEPS_PER_SECOND ** 2
/** A stick pushed less than this far to a side is only pushed up or down. */
const PUSHED = 0.3

export type Player = Readonly<{
  /** The middle of their feet. */
  x: number
  y: number
  facing: 1 | -1
  /** How fast they go down, or up if it is below 0. */
  fallSpeed: number
  isStanding: boolean
}>

export const newPlayer = (x: number): Player => ({
  x,
  y: FLOOR,
  facing: 1,
  fallSpeed: 0,
  isStanding: true,
})

/** What feet at `x` land on as they go down from one height to another. */
const landingAt = (x: number, from: number, to: number): number | null => {
  const reach = PLAYER.width / 2
  const tops = PLATFORMS.filter(
    (each) => x + reach > each.x && x - reach < each.x + each.width,
  ).map(({ y }) => y)
  const met = [...tops, FLOOR].filter((top) => from <= top && to >= top)
  return met.length === 0 ? null : Math.min(...met)
}

const run = (player: Player, { move }: GameInput): Player => {
  if (Math.abs(move.x) < PUSHED) return player
  const facing = move.x < 0 ? -1 : 1
  const x = betweenWalls(player.x + facing * RUN_SPEED, PLAYER.width / 2)
  return { ...player, x, facing }
}

const fall = (player: Player): Player => {
  const fallSpeed = player.fallSpeed + GRAVITY
  const y = player.y + fallSpeed
  const landing = landingAt(player.x, player.y, y)
  return landing === null
    ? { ...player, y, fallSpeed, isStanding: false }
    : { ...player, y: landing, fallSpeed: 0, isStanding: true }
}

export const stepPlayer = (player: Player, input: GameInput): Player =>
  fall(run(player, input))
