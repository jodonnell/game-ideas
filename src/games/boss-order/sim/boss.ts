import type { Vector } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { betweenWalls, FLOOR } from "./arena"

export const BOSS = { reach: 70, health: 120 } as const

const REST_STEPS = 55
const SIGN_STEPS = 46
const ROLL_SPEED = 640 / STEPS_PER_SECOND

export type Attack = "roll"

export type Boss = Readonly<{
  /** Its middle: it is a wheel. */
  x: number
  y: number
  health: number
  /** It rests, then gives the sign of an attack, and then does it. */
  act: "rest" | "sign" | "attack"
  /** The attack that it does, or did last. */
  attack: Attack
  /** How long it still rests or gives its sign. */
  stepsLeft: number
  facing: 1 | -1
}>

export const newBoss = (x: number): Boss => ({
  x,
  y: FLOOR - BOSS.reach,
  health: BOSS.health,
  act: "rest",
  attack: "roll",
  stepsLeft: REST_STEPS,
  facing: -1,
})

export const isInBoss = ({ x, y }: Vector, boss: Boss) =>
  Math.hypot(x - boss.x, y - boss.y) < BOSS.reach

/** How long its signs are to be seen. */
export const signSteps = (_boss: Boss) => SIGN_STEPS

const goTo = (boss: Boss, x: number): Boss => ({
  ...boss,
  x: betweenWalls(x, BOSS.reach),
})

const beginRest = (boss: Boss): Boss => ({
  ...boss,
  act: "rest",
  stepsLeft: REST_STEPS,
})

/** Towards the player, or away from a wall that it stands against. */
const wayToRoll = ({ x }: Boss, playerX: number): 1 | -1 => {
  const towards = playerX < x ? -1 : 1
  return betweenWalls(x + towards, BOSS.reach) === x
    ? (-towards as 1 | -1)
    : towards
}

const beginSign = (boss: Boss, playerX: number): Boss => ({
  ...boss,
  act: "sign",
  stepsLeft: signSteps(boss),
  facing: wayToRoll(boss, playerX),
})

const roll = (boss: Boss): Boss => {
  const rolled = goTo(boss, boss.x + boss.facing * ROLL_SPEED)
  return rolled.x === boss.x ? beginRest(boss) : rolled
}

/** What it does next. It begins nothing if there is no player to fight. */
export const stepBoss = (boss: Boss, playerX: number | null): Boss => {
  if (boss.act === "attack") return roll(boss)
  if (boss.stepsLeft > 0) return { ...boss, stepsLeft: boss.stepsLeft - 1 }
  if (boss.act === "sign") return roll({ ...boss, act: "attack" })
  return playerX === null ? boss : beginSign(boss, playerX)
}
