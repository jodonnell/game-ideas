import { FIELD } from "@/src/sim/field"
import type { GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { BOSS, isInBoss, newBoss, stepBoss, type Boss } from "./boss"
import { bulletFrom, flyOn, type Bullet } from "./bullets"
import {
  FIRE_STEPS,
  hurt,
  isTouching,
  listen,
  newPlayer,
  stepPlayer,
  type Player,
} from "./player"

/** How long everything stands still, so that a heavy blow is felt. */
export const STOP_STEPS = { hurt: 8, end: 24 } as const

export type State = Readonly<{
  /** How long the fight took so far. */
  steps: number
  /** For how many steps everything still stands still. */
  stopped: number
  player: Player
  boss: Boss
  bullets: readonly Bullet[]
}>

export const begin = (_seed: number): State => ({
  steps: 0,
  stopped: 0,
  player: newPlayer(FIELD.width / 4),
  boss: newBoss((FIELD.width * 3) / 4),
  bullets: [],
})

const isOver = ({ player, boss }: State) =>
  player.health === 0 || boss.health === 0

const shootOn = (state: State): State => {
  const { player, boss } = state
  const flying = flyOn(state.bullets)
  const missed = flying.filter((bullet) => !isInBoss(bullet, boss))
  const health = Math.max(0, boss.health - (flying.length - missed.length))
  const hasFired = player.untilShot === FIRE_STEPS
  return {
    ...state,
    boss: { ...boss, health },
    bullets: hasFired ? [...missed, bulletFrom(player)] : missed,
  }
}

const strike = (state: State): State => {
  const { player, boss } = state
  if (player.safe > 0 || !isTouching(player, boss, BOSS.reach)) return state
  return {
    ...state,
    stopped: STOP_STEPS.hurt,
    player: hurt(player, boss.x),
  }
}

const fight = (state: State, input: GameInput): State => {
  const steps = state.steps + 1
  const player = listen(state.player, input)
  if (state.stopped > 0) {
    return { ...state, steps, player, stopped: state.stopped - 1 }
  }
  const moved = {
    ...state,
    steps,
    player: stepPlayer(player, input),
    boss: stepBoss(state.boss, player.x),
  }
  const shot = shootOn(moved)
  const next = isOver(shot) ? shot : strike(shot)
  return isOver(next) ? { ...next, stopped: STOP_STEPS.end } : next
}

/** Once it is over, whoever is left stays, and what flies still flies on. */
const rest = (state: State, input: GameInput): State => {
  if (state.stopped > 0) return { ...state, stopped: state.stopped - 1 }
  return {
    ...state,
    player: stepPlayer(state.player, input),
    boss: stepBoss(state.boss, null),
    bullets: flyOn(state.bullets),
  }
}

export const step = (state: State, input: GameInput): State =>
  isOver(state) ? rest(state, input) : fight(state, input)

export const outcome = (state: State): string | null => {
  if (!isOver(state)) return null
  const seconds = (state.steps / STEPS_PER_SECOND).toFixed(1)
  return state.boss.health === 0
    ? `You broke the Millstone in ${seconds} seconds`
    : `The Millstone won after ${seconds} seconds`
}
