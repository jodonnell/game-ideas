import { FIELD } from "@/src/sim/field"
import { NO_INPUT, type GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import {
  BOSS,
  damageOf,
  hasLoosened,
  hasSlammed,
  isAngry,
  isInBoss,
  peeksFor,
  loseHealth,
  newBoss,
  stepBoss,
  type Boss,
} from "./boss"
import { FLOOR } from "./arena"
import { bulletFrom, flyOn, type Bullet } from "./bullets"
import {
  FIRE_STEPS,
  hurt,
  isTouching,
  listen,
  newPlayer,
  PLAYER,
  stepPlayer,
  type Player,
} from "./player"
import { fallOn, STONE, stonesFrom, type Stone } from "./stones"
import { runOn, WAVE, wavesFrom, type Wave } from "./waves"

/** How long everything stands still, so that a heavy blow is felt. */
export const STOP_STEPS = { hurt: 8, angry: 20, end: 24 } as const

/** How long the last blow is watched before the words come. */
export const END_STEPS = { won: 200, lost: 110 } as const

export type State = Readonly<{
  /** How long the fight took so far, once the boss had come in. */
  steps: number
  /** For how many steps everything still stands still. */
  stopped: number
  /** How long ago the fight ended. */
  stepsOver: number
  /** Whether the player did anything yet. */
  hasPlayed: boolean
  player: Player
  boss: Boss
  bullets: readonly Bullet[]
  waves: readonly Wave[]
  stones: readonly Stone[]
}>

/** Who meets the boss for the first time sees more of how it comes in. */
export const begin = (seed: number, isNew = false): State => ({
  steps: 0,
  stopped: 0,
  stepsOver: 0,
  hasPlayed: false,
  player: newPlayer(FIELD.width / 4),
  boss: newBoss((FIELD.width * 3) / 4, seed, isNew),
  bullets: [],
  waves: [],
  stones: [],
})

/** Whether one of the two is beaten. */
export const isOver = ({ player, boss }: State) =>
  player.health === 0 || boss.health === 0

/** The bullets that hit the boss as they fly on. */
export const hitsOn = (boss: Boss, bullets: readonly Bullet[]) =>
  flyOn(bullets).filter((bullet) => isInBoss(bullet, boss))

/** Those that fly on past it. */
const missesOf = (boss: Boss, bullets: readonly Bullet[]) =>
  flyOn(bullets).filter((bullet) => !isInBoss(bullet, boss))

const shootOn = (state: State): State => {
  const { player, boss } = state
  const damage = hitsOn(boss, state.bullets)
    .map((bullet) => damageOf(bullet, boss))
    .reduce((sum, each) => sum + each, 0)
  const missed = missesOf(boss, state.bullets)
  const struck = loseHealth(boss, damage)
  const turnsAngry = isAngry(struck) && !isAngry(boss)
  return {
    ...state,
    stopped: turnsAngry ? STOP_STEPS.angry : state.stopped,
    boss: struck,
    bullets:
      player.untilShot === FIRE_STEPS
        ? [...missed, bulletFrom(player)]
        : missed,
  }
}

/** Lets whatever touches the player hurt them. */
const strike = (state: State): State => {
  const { player, boss, waves, stones } = state
  if (player.safe > 0) return state
  const dangers = [
    { x: boss.x, y: boss.y, reach: BOSS.hurts },
    ...waves.map(({ x, y }) => ({ x, y, reach: WAVE.reach })),
    ...stones.map(({ x, y }) => ({ x, y, reach: STONE.reach })),
  ]
  const met = dangers.find((each) => isTouching(player, each, each.reach))
  if (!met) return state
  // It may have got angry in the same step, which is a longer stop.
  const stopped = Math.max(state.stopped, STOP_STEPS.hurt)
  return { ...state, stopped, player: hurt(player, met.x) }
}

/** Without a player to fight, the boss begins nothing more. */
const moveBoss = (state: State, playerX: number | null): State => {
  const isBeaten = state.boss.health === 0
  const { y, isStanding } = state.player
  const isUp = isStanding && y < FLOOR
  const boss = isBeaten ? state.boss : stepBoss(state.boss, playerX, isUp)
  const waves = runOn(state.waves)
  const stones = fallOn(state.stones)
  return {
    ...state,
    boss,
    waves: hasSlammed(state.boss, boss)
      ? [...waves, ...wavesFrom(boss)]
      : waves,
    stones: hasLoosened(state.boss, boss)
      ? [...stones, ...stonesFrom(boss)]
      : stones,
  }
}

const plays = ({ move, primary, secondary, use }: GameInput) =>
  move.x !== 0 ||
  move.y !== 0 ||
  [primary, secondary, use].some((each) => each.isDown || each.isPressed)

const fight = (state: State, input: GameInput): State => {
  const steps = state.boss.act === "enter" ? 0 : state.steps + 1
  const listening = listen(state.player, input)
  if (state.stopped > 0) {
    const stopped = state.stopped - 1
    return { ...state, steps, player: listening, stopped }
  }
  const player = stepPlayer(listening, input)
  const hasPlayed = state.hasPlayed || plays(input)
  const next = { ...state, steps, player, hasPlayed }
  // Once it has looked in, it lets them read which buttons there are.
  const waits = peeksFor(state.boss) === 1 && !hasPlayed
  const shot = shootOn(waits ? next : moveBoss(next, player.x))
  if (shot.boss.health === 0) {
    // Whatever it threw falls to dust with it.
    return { ...shot, stones: [], waves: [], stopped: STOP_STEPS.end }
  }
  const struck = strike(shot)
  return isOver(struck) ? { ...struck, stopped: STOP_STEPS.end } : struck
}

/** Once it is over, whoever is left stays, and what flies still flies on. */
const rest = (state: State): State => {
  if (state.stopped > 0) return { ...state, stopped: state.stopped - 1 }
  const player = { ...state.player, shotWanted: false, jumpWanted: 0 }
  return {
    ...moveBoss(state, null),
    stepsOver: state.stepsOver + 1,
    player: stepPlayer(player, NO_INPUT),
    bullets: missesOf(state.boss, state.bullets),
  }
}

export const step = (state: State, input: GameInput): State =>
  isOver(state) ? rest(state) : fight(state, input)

const hurtSoOften = ({ player }: State) => {
  const times = PLAYER.health - player.health
  if (times === 0) return "unhurt"
  return times === 1 ? "hurt once" : `hurt ${times} times`
}

export const outcome = (state: State): string | null => {
  const hasWon = state.boss.health === 0
  if (state.stepsOver < (hasWon ? END_STEPS.won : END_STEPS.lost)) return null
  const seconds = (state.steps / STEPS_PER_SECOND).toFixed(1)
  const left = Math.ceil((100 * state.boss.health) / BOSS.health)
  return hasWon
    ? `You broke the Millstone in ${seconds} seconds, ${hurtSoOften(state)}`
    : `The Millstone won after ${seconds} seconds, with ${left}% of it left`
}
