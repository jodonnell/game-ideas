import { FIELD } from "@/src/sim/field"
import type { GameInput } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { isInBoss, newBoss, type Boss } from "./boss"
import { bulletFrom, flyOn, type Bullet } from "./bullets"
import { FIRE_STEPS, newPlayer, stepPlayer, type Player } from "./player"

export type State = Readonly<{
  /** How long the fight took so far. */
  steps: number
  player: Player
  boss: Boss
  bullets: readonly Bullet[]
}>

export const begin = (_seed: number): State => ({
  steps: 0,
  player: newPlayer(FIELD.width / 4),
  boss: newBoss((FIELD.width * 3) / 4),
  bullets: [],
})

const isOver = ({ boss }: State) => boss.health === 0

export const step = (state: State, input: GameInput): State => {
  const player = stepPlayer(state.player, input)
  const { boss } = state
  const flying = flyOn(state.bullets)
  const missed = flying.filter((bullet) => !isInBoss(bullet, boss))
  const hits = flying.length - missed.length
  const hasFired = player.untilShot === FIRE_STEPS
  return {
    ...state,
    steps: isOver(state) ? state.steps : state.steps + 1,
    player,
    boss: { ...boss, health: Math.max(0, boss.health - hits) },
    bullets: hasFired ? [...missed, bulletFrom(player)] : missed,
  }
}

export const outcome = (state: State): string | null =>
  isOver(state)
    ? `Millstone broken in ${(state.steps / STEPS_PER_SECOND).toFixed(1)} seconds`
    : null
