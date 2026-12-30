import type { GameInput, Vector } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { betweenWalls, FLOOR, PLATFORMS } from "./arena"

export const PLAYER = { width: 36, health: 5 } as const

const RUN_SPEED = 400 / STEPS_PER_SECOND
/** Added to the falling speed in each step: more on the way down. */
const GRAVITY = {
  up: 3000 / STEPS_PER_SECOND ** 2,
  down: 4200 / STEPS_PER_SECOND ** 2,
}
const JUMP_SPEED = 1240 / STEPS_PER_SECOND
/** A jump that is let go of rises no faster than this from then on. */
const CUT_SPEED = 480 / STEPS_PER_SECOND
/** A jump pressed this many steps too early is still done on landing. */
export const EARLY_STEPS = 7
/** One can still jump this many steps after leaving a ledge. */
export const LEDGE_STEPS = 6
/** From one shot to the next while the button is held. */
export const FIRE_STEPS = 10
/** For how long nothing can hurt them again after a hit. */
export const SAFE_STEPS = 80
/** For how long a hit throws them back. */
export const KNOCKED_STEPS = 14
const KNOCK_SPEED = { x: 430 / STEPS_PER_SECOND, up: 420 / STEPS_PER_SECOND }
/** A stick pushed less than this far to a side is only pushed up or down. */
const PUSHED = 0.3
/** Pushed further down than this, they drop through a platform. */
const DOWN = 0.7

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
  /** A shot was asked for that hasn't come yet. */
  shotWanted: boolean
  /** Steps until they can shoot again. It is all of `FIRE_STEPS` as they do. */
  untilShot: number
  health: number
  /** For how many steps nothing can hurt them. */
  safe: number
  /** Where the last hit throws them. */
  knockedTo: 1 | -1
}>

export const newPlayer = (x: number): Player => ({
  x,
  y: FLOOR,
  facing: 1,
  fallSpeed: 0,
  isStanding: true,
  jumpWanted: 0,
  footing: LEDGE_STEPS,
  shotWanted: false,
  untilShot: 0,
  health: PLAYER.health,
  safe: 0,
  knockedTo: -1,
})

/** Whether a hit still throws them back, so that they can't run. */
export const isKnocked = ({ safe }: Player) =>
  safe >= SAFE_STEPS - KNOCKED_STEPS

/** What feet at `x` land on as they go down from one height to another. */
const landingAt = (
  x: number,
  from: number,
  to: number,
  dropsThrough: boolean,
): number | null => {
  const reach = PLAYER.width / 2
  const platforms = dropsThrough ? [] : PLATFORMS
  const tops = platforms
    .filter((each) => x + reach > each.x && x - reach < each.x + each.width)
    .map(({ y }) => y)
  const met = [...tops, FLOOR].filter((top) => from <= top && to >= top)
  return met.length === 0 ? null : Math.min(...met)
}

/** Remembers what is pressed, for as soon as it can be done. */
export const listen = (
  player: Player,
  { primary, secondary, use }: GameInput,
): Player => ({
  ...player,
  jumpWanted: primary.isPressed ? EARLY_STEPS : player.jumpWanted,
  shotWanted: player.shotWanted || secondary.isPressed || use.isPressed,
})

const run = (player: Player, { move }: GameInput): Player => {
  if (isKnocked(player)) {
    const x = player.x + player.knockedTo * KNOCK_SPEED.x
    return { ...player, x: betweenWalls(x, PLAYER.width / 2) }
  }
  if (Math.abs(move.x) < PUSHED) return player
  const facing = move.x < 0 ? -1 : 1
  const x = betweenWalls(player.x + facing * RUN_SPEED, PLAYER.width / 2)
  return { ...player, x, facing }
}

const jump = (player: Player, { primary }: GameInput): Player => {
  if (player.jumpWanted > 0 && player.footing > 0) {
    return { ...player, jumpWanted: 0, footing: 0, fallSpeed: -JUMP_SPEED }
  }
  const fallSpeed = primary.isDown
    ? player.fallSpeed
    : Math.max(-CUT_SPEED, player.fallSpeed)
  return { ...player, jumpWanted: player.jumpWanted - 1, fallSpeed }
}

const fall = (player: Player, { move }: GameInput): Player => {
  const fallSpeed =
    player.fallSpeed + (player.fallSpeed < 0 ? GRAVITY.up : GRAVITY.down)
  const y = player.y + fallSpeed
  const landing = landingAt(player.x, player.y, y, move.y > DOWN)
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
  const untilShot = Math.max(0, player.untilShot - 1)
  const wants = player.shotWanted || secondary.isDown || use.isDown
  return wants && untilShot === 0
    ? { ...player, shotWanted: false, untilShot: FIRE_STEPS }
    : { ...player, untilShot }
}

/** Takes some health, and throws them away from what did it. */
export const hurt = (player: Player, by: number): Player => ({
  ...player,
  health: player.health - 1,
  safe: SAFE_STEPS,
  knockedTo: player.x < by ? -1 : 1,
  fallSpeed: -KNOCK_SPEED.up,
  isStanding: false,
  footing: 0,
})

export const stepPlayer = (before: Player, input: GameInput): Player => {
  const player = { ...before, safe: Math.max(0, before.safe - 1) }
  return shoot(fall(jump(run(player, input), input), input), input)
}

/** Whether they have just jumped, and weren't thrown up by a hit. */
export const hasJumped = (before: Player, now: Player) =>
  before.fallSpeed >= 0 && now.fallSpeed < -KNOCK_SPEED.up

export const hasLanded = (before: Player, now: Player) =>
  !before.isStanding && now.isStanding

/** What can be hurt is a little smaller than what is seen. */
export const HURT = { reach: 11, top: 46, bottom: 6 } as const

/** Whether something round touches them. */
export const isTouching = (
  { x, y }: Player,
  round: Vector,
  reach: number,
): boolean => {
  const nearestX = Math.max(x - HURT.reach, Math.min(x + HURT.reach, round.x))
  const nearestY = Math.max(y - HURT.top, Math.min(y - HURT.bottom, round.y))
  return Math.hypot(nearestX - round.x, nearestY - round.y) < reach
}
