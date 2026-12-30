import type { Vector } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { randomBelow, seedRandom } from "@/src/sim/random"
import { FIELD } from "@/src/sim/field"
import { betweenWalls, FLOOR } from "./arena"

export const BOSS = { reach: 70, health: 120 } as const
/** `y` is from the middle of the boss. */
export const EYE = { y: -14, reach: 27 } as const
const EYE_DAMAGE = 3

const HIGH_UP = -2 * BOSS.reach
const ENTER_STEPS = 95
/** How long it stays where it came down before it goes on. */
export const LANDED_STEPS = 58
const ENTER_SPEED = 2800 / STEPS_PER_SECOND
const REST_STEPS = 55
const ANGRY_REST_STEPS = 34
const SIGN_STEPS = 46
/** The second sign is shorter if the same comes again: one knows it by then. */
const SIGN_AGAIN_STEPS = 32
const ROLL_SPEED = 740 / STEPS_PER_SECOND
/** Added to its speed in each step of a roll: it is heavy. */
const ROLL_GAIN = ROLL_SPEED / 32

/** Angry, it comes back from a roll in so many bounds, from wall to wall. */
const BOUNDS = 3
const BOUND_STEPS = 36
export const BOUND_HEIGHT = 135
const LEAP_RISE_STEPS = 28
const LEAP_HANG_STEPS = 14
export const LEAP_FALL_STEPS = 12
const LEAP_STEPS = LEAP_RISE_STEPS + LEAP_HANG_STEPS + LEAP_FALL_STEPS
const LEAP_HEIGHT = 380

/** How long it stays where it is while stones fall. */
const STONES_STEPS = 66

export type Attack = "roll" | "leap" | "stones"
const ALL_ATTACKS: readonly Attack[] = ["roll", "leap", "stones"]

export type Boss = Readonly<{
  /** Its middle: it is a wheel. */
  x: number
  y: number
  health: number
  /** It comes in from above. Then it rests, gives the sign of an attack, and then does it. */
  act: "enter" | "rest" | "sign" | "attack"
  /** The attack that it does, or did last. */
  attack: Attack | null
  /** It does the same attack for the second time. */
  isAgain: boolean
  /** What it does before it does anything again. */
  toCome: readonly Attack[]
  /** How long it still rests, gives its sign, or goes on with its attack. */
  stepsLeft: number
  facing: 1 | -1
  /** How fast it rolls. */
  speed: number
  /** Where its leap comes down. */
  target: number
  /** Whether stones fall in the odd columns, or in the even ones. */
  marksOdd: boolean
  random: number
}>

export const newBoss = (x: number, seed: number): Boss => ({
  x,
  y: HIGH_UP,
  health: BOSS.health,
  act: "enter",
  attack: null,
  isAgain: false,
  toCome: [],
  stepsLeft: ENTER_STEPS,
  facing: -1,
  speed: 0,
  target: x,
  marksOdd: false,
  random: seedRandom(seed),
})

export const isInBoss = ({ x, y }: Vector, boss: Boss) =>
  Math.hypot(x - boss.x, y - boss.y) < BOSS.reach

/** It opens its eye wide as it gives a sign, and can be hit there then. */
export const hitsEye = ({ y }: Vector, boss: Boss) =>
  boss.act === "sign" && Math.abs(y - boss.y - EYE.y) < EYE.reach

export const damageOf = (bullet: Vector, boss: Boss) =>
  hitsEye(bullet, boss) ? EYE_DAMAGE : 1

/** Below half its health, it does each attack twice, and rests less. */
export const isAngry = ({ health }: Boss) => health <= BOSS.health / 2

/** The second half of a roll goes back in bounds: one stays under it. */
export const isBounding = ({ attack, isAgain }: Boss) =>
  attack === "roll" && isAgain

/** How long its sign is to be seen. */
export const signSteps = (boss: Boss) =>
  boss.isAgain && !isBounding(boss) ? SIGN_AGAIN_STEPS : SIGN_STEPS

const enter = (boss: Boss): Boss => {
  const stepsLeft = boss.stepsLeft - 1
  const height = Math.max(0, stepsLeft - LANDED_STEPS) * ENTER_SPEED
  const y = Math.max(HIGH_UP, FLOOR - BOSS.reach - height)
  return { ...boss, y, stepsLeft, act: stepsLeft === 0 ? "rest" : "enter" }
}

/** The other way than the first time, or into the columns that were free. */
const beginAgain = (boss: Boss): Boss => ({
  ...boss,
  act: "sign",
  isAgain: true,
  stepsLeft: signSteps({ ...boss, isAgain: true }),
  facing: boss.facing === 1 ? -1 : 1,
  marksOdd: !boss.marksOdd,
})

const endAttack = (boss: Boss): Boss =>
  isAngry(boss) && !boss.isAgain
    ? beginAgain(boss)
    : {
        ...boss,
        act: "rest",
        isAgain: false,
        stepsLeft: isAngry(boss) ? ANGRY_REST_STEPS : REST_STEPS,
      }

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

/** Each once, in any order, and then all of them again. Never one twice. */
const chooseAttack = (boss: Boss): Boss => {
  const left = boss.toCome.length > 0 ? boss.toCome : ALL_ATTACKS
  const choice = left.filter((each) => each !== boss.attack)
  const { value, random } = randomBelow(boss.random, choice.length)
  const attack = choice[value]
  const toCome = left.filter((each) => each !== attack)
  return { ...boss, attack, toCome, random }
}

const beginSign = (boss: Boss, playerX: number): Boss => {
  const marks = randomBelow(boss.random, 2)
  return {
    ...aim(boss, playerX),
    act: "sign",
    stepsLeft: signSteps(boss),
    facing: wayToRoll(boss, playerX),
    marksOdd: marks.value === 1,
    random: marks.random,
  }
}

const roll = (boss: Boss): Boss => {
  const speed = Math.min(ROLL_SPEED, boss.speed + ROLL_GAIN)
  const rolled = {
    ...boss,
    speed,
    x: betweenWalls(boss.x + boss.facing * speed, BOSS.reach),
  }
  return rolled.x === boss.x ? endAttack(boss) : rolled
}

const BOUND_LENGTH = (FIELD.width - 2 * BOSS.reach) / BOUNDS

/** Where it comes down as it bounds back. */
export const boundMarks = ({ facing }: Boss): readonly number[] => {
  const wall = facing === 1 ? BOSS.reach : FIELD.width - BOSS.reach
  return Array.from(
    { length: BOUNDS },
    (_, i) => wall + facing * BOUND_LENGTH * (i + 1),
  )
}

const bound = (boss: Boss): Boss => {
  const stepsLeft = boss.stepsLeft - 1
  const progress = 1 - (stepsLeft % BOUND_STEPS) / BOUND_STEPS
  const bounded = {
    ...boss,
    stepsLeft,
    x: boss.x + (boss.facing * BOUND_LENGTH) / BOUND_STEPS,
    y: FLOOR - BOSS.reach - BOUND_HEIGHT * 4 * progress * (1 - progress),
  }
  return stepsLeft === 0 ? endAttack(bounded) : bounded
}

/** It rises, hangs over its target, and falls fast. */
const leap = (boss: Boss): Boss => {
  const stepsLeft = boss.stepsLeft - 1
  const toRise = Math.max(0, stepsLeft - LEAP_FALL_STEPS - LEAP_HANG_STEPS)
  const rising = toRise / LEAP_RISE_STEPS
  const falling = Math.max(0, 1 - stepsLeft / LEAP_FALL_STEPS)
  const leapt = {
    ...boss,
    stepsLeft,
    x: boss.x + (boss.target - boss.x) / (toRise + 1),
    y: FLOOR - BOSS.reach - LEAP_HEIGHT * (1 - rising ** 2 - falling ** 2),
  }
  return stepsLeft === 0 ? endAttack(leapt) : leapt
}

const waitForStones = (boss: Boss): Boss =>
  boss.stepsLeft > 0
    ? { ...boss, stepsLeft: boss.stepsLeft - 1 }
    : endAttack(boss)

const ATTACK_STEPS = {
  roll: BOUNDS * BOUND_STEPS,
  leap: LEAP_STEPS,
  stones: STONES_STEPS,
} as const

const attack = (boss: Boss): Boss => {
  if (isBounding(boss)) return bound(boss)
  if (boss.attack === "roll") return roll(boss)
  return boss.attack === "leap" ? leap(boss) : waitForStones(boss)
}

const beginAttack = (boss: Boss): Boss => ({
  ...boss,
  act: "attack",
  speed: 0,
  stepsLeft: boss.attack === null ? 0 : ATTACK_STEPS[boss.attack],
})

/** What it does next. It begins nothing if there is no player to fight. */
export const stepBoss = (boss: Boss, playerX: number | null): Boss => {
  if (boss.act === "enter") return enter(boss)
  if (boss.act === "attack") return attack(boss)
  if (boss.act === "rest") {
    if (boss.stepsLeft > 0) return { ...boss, stepsLeft: boss.stepsLeft - 1 }
    return playerX === null ? boss : beginSign(chooseAttack(boss), playerX)
  }
  const aimed = playerX === null ? boss : aim(boss, playerX)
  return boss.stepsLeft > 0
    ? { ...aimed, stepsLeft: boss.stepsLeft - 1 }
    : attack(beginAttack(aimed))
}

/** Whether it has just begun to let stones fall. */
export const hasLoosened = (before: Boss, now: Boss) =>
  before.act === "sign" && now.act === "attack" && now.attack === "stones"

/** Whether it has just come down from a leap. */
export const hasSlammed = (before: Boss, now: Boss) =>
  before.act === "attack" && before.attack === "leap" && now.act !== "attack"

/** Whether it has just touched the floor between two bounds, or after them. */
export const hasBounced = (before: Boss) =>
  before.act === "attack" &&
  isBounding(before) &&
  before.stepsLeft % BOUND_STEPS === 1
