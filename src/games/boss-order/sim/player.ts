import type { GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { betweenWalls, FLOOR, PLATFORMS } from "./arena"

export const PLAYER = { width: 36, height: 52 } as const

const RUN_SPEED = 400 / STEPS_PER_SECOND
/** Added to the falling speed in each step. */
const GRAVITY = 3000 / STEPS_PER_SECOND ** 2
const JUMP_SPEED = 1130 / STEPS_PER_SECOND
/** A jump that is let go of rises no faster than this from then on. */
const CUT_SPEED = 330 / STEPS_PER_SECOND
/** A jump pressed this many steps too early is still done on landing. */
export const EARLY_STEPS = 7
/** One can still jump this many steps after leaving a ledge. */
export const LEDGE_STEPS = 6
/** From one shot to the next while the button is held. */
export const FIRE_STEPS = 10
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
  /** For how many steps a press of the jump button still counts. */
  jumpWanted: number
  /** For how many steps they can still jump as if they stood. */
  footing: number
  /** Steps until they can shoot again. It is all of `FIRE_STEPS` as they do. */
  untilShot: number
}>

export const newPlayer = (x: number): Player => ({
  x,
  y: FLOOR,
  facing: 1,
  fallSpeed: 0,
  isStanding: true,
  jumpWanted: 0,
  footing: LEDGE_STEPS,
  untilShot: 0,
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

const jump = (player: Player, { primary }: GameInput): Player => {
  const jumpWanted = primary.isPressed ? EARLY_STEPS : player.jumpWanted - 1
  if (jumpWanted > 0 && player.footing > 0) {
    return { ...player, jumpWanted: 0, footing: 0, fallSpeed: -JUMP_SPEED }
  }
  const fallSpeed = primary.isDown
    ? player.fallSpeed
    : Math.max(-CUT_SPEED, player.fallSpeed)
  return { ...player, jumpWanted, fallSpeed }
}

const fall = (player: Player): Player => {
  const fallSpeed = player.fallSpeed + GRAVITY
  const y = player.y + fallSpeed
  const landing = landingAt(player.x, player.y, y)
  return landing === null
    ? {
        ...player,
        y,
        fallSpeed,
        isStanding: false,
        footing: player.footing - 1,
      }
    : {
        ...player,
        y: landing,
        fallSpeed: 0,
        isStanding: true,
        footing: LEDGE_STEPS,
      }
}

const shoot = (player: Player, { secondary, use }: GameInput): Player => {
  const wants = [secondary, use].some((each) => each.isDown || each.isPressed)
  const untilShot = Math.max(0, player.untilShot - 1)
  return {
    ...player,
    untilShot: wants && untilShot === 0 ? FIRE_STEPS : untilShot,
  }
}

export const stepPlayer = (player: Player, input: GameInput): Player =>
  shoot(fall(jump(run(player, input), input)), input)
