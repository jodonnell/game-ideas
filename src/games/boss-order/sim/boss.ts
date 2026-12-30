import type { Vector } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { betweenWalls, FLOOR } from "./arena"

export const BOSS = { reach: 70, health: 120 } as const

const REST_STEPS = 55
const SIGN_STEPS = 46
const ROLL_SPEED = 640 / STEPS_PER_SECOND

const LEAP_STEPS = 52
const LEAP_HEIGHT = 380

export type Attack = "roll" | "leap"

export type Boss = Readonly<{
  /** Its middle: it is a wheel. */
  x: number
  y: number
  health: number
  /** It rests, then gives the sign of an attack, and then does it. */
  act: "rest" | "sign" | "attack"
  /** The attack that it does, or did last. */
  attack: Attack
  /** How long it still rests, gives its sign, or is in the air. */
  stepsLeft: number
  facing: 1 | -1
  /** Where its leap comes down. */
  target: number
}>

export const newBoss = (x: number): Boss => ({
  x,
  y: FLOOR - BOSS.reach,
  health: BOSS.health,
  act: "rest",
  attack: "roll",
  stepsLeft: REST_STEPS,
  facing: -1,
  target: x,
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

/** Its leap comes down where the player is until it begins. */
const aim = (boss: Boss, playerX: number): Boss => ({
  ...boss,
  target: betweenWalls(playerX, BOSS.reach),
})

const beginSign = (boss: Boss, playerX: number): Boss => ({
  ...aim(boss, playerX),
  act: "sign",
  attack: boss.attack === "roll" ? "leap" : "roll",
  stepsLeft: signSteps(boss),
  facing: wayToRoll(boss, playerX),
})

const roll = (boss: Boss): Boss => {
  const rolled = goTo(boss, boss.x + boss.facing * ROLL_SPEED)
  return rolled.x === boss.x ? beginRest(boss) : rolled
}

const leap = (boss: Boss): Boss => {
  const stepsLeft = boss.stepsLeft - 1
  const progress = 1 - stepsLeft / LEAP_STEPS
  const leapt = {
    ...boss,
    stepsLeft,
    x: boss.x + (boss.target - boss.x) / boss.stepsLeft,
    y: FLOOR - BOSS.reach - LEAP_HEIGHT * 4 * progress * (1 - progress),
  }
  return stepsLeft === 0 ? beginRest(leapt) : leapt
}

const ATTACKS = { roll, leap }

/** What it does next. It begins nothing if there is no player to fight. */
export const stepBoss = (boss: Boss, playerX: number | null): Boss => {
  const attack = ATTACKS[boss.attack]
  if (boss.act === "attack") return attack(boss)
  if (boss.act === "rest") {
    if (boss.stepsLeft > 0) return { ...boss, stepsLeft: boss.stepsLeft - 1 }
    return playerX === null ? boss : beginSign(boss, playerX)
  }
  const aimed = playerX === null ? boss : aim(boss, playerX)
  return boss.stepsLeft > 0
    ? { ...aimed, stepsLeft: boss.stepsLeft - 1 }
    : attack({ ...aimed, act: "attack", stepsLeft: LEAP_STEPS })
}

/** Whether it has just come down from a leap. */
export const hasSlammed = (before: Boss, now: Boss) =>
  before.act === "attack" && before.attack === "leap" && now.act !== "attack"
