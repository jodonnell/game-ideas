import type { Vector } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { randomBelow, seedRandom } from "@/src/sim/random"
import { FIELD } from "@/src/sim/field"
import { betweenWalls, FLOOR } from "./arena"

/** Its very rim is only stone dust: it hurts a little further in. */
export const BOSS = { reach: 96, hurts: 86, health: 130 } as const
/** `y` is from the middle of the boss. */
export const EYE = { y: -19, reach: 37 } as const
const EYE_DAMAGE = 3
const CROUCH = 0.32

const HIGH_UP = -2 * BOSS.reach
const ENTER_STEPS = 95
/** Before that it looks in from above, if the player never met it. */
export const PEEK = {
  steps: 104,
  /** How many of them it comes in for, and is gone again for at the end. */
  comes: 16,
  goes: 7,
  gone: 20,
  y: 46,
} as const
/** How long it stays where it came down before it goes on. */
export const LANDED_STEPS = 58
const ENTER_SPEED = 2800 / STEPS_PER_SECOND
const REST_STEPS = 55
const ANGRY_REST_STEPS = 42
/** For how long it roars as it gets angry. */
export const ROAR_STEPS = 58
const SIGN_STEPS = 46
/** The first sign of each attack is longer: one has to learn it. */
const NEW_SIGN_STEPS = 68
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
export const LEAP_HANG_STEPS = 14
export const LEAP_FALL_STEPS = 12
const LEAP_STEPS = LEAP_RISE_STEPS + LEAP_HANG_STEPS + LEAP_FALL_STEPS
export const LEAP_HEIGHT = 380

/** How long it stays where it is while stones fall. */
const STONES_STEPS = 66
const HASTY_STONES_STEPS = 30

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
  /** Angry, it does two attacks before it rests: this is the second. */
  isSecond: boolean
  /** The second is the same as the first. */
  isAgain: boolean
  /** How many attacks it chose so far. The first ones are all different. */
  chosen: number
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

export const newBoss = (x: number, seed: number, isNew: boolean): Boss => ({
  x,
  y: HIGH_UP,
  health: BOSS.health,
  act: "enter",
  attack: null,
  isSecond: false,
  isAgain: false,
  chosen: 0,
  toCome: [],
  stepsLeft: ENTER_STEPS + (isNew ? PEEK.steps : 0),
  facing: -1,
  speed: 0,
  target: x,
  marksOdd: false,
  random: seedRandom(seed),
})

export const isInBoss = ({ x, y }: Vector, boss: Boss) =>
  Math.hypot(x - boss.x, y - boss.y) < BOSS.reach

/** The second half of a roll goes back in bounds: one stays under it. */
export const isBounding = ({ attack, isAgain }: Boss) =>
  attack === "roll" && isAgain

/** How long its sign is to be seen. */
export const signSteps = (boss: Boss) => {
  if (boss.isAgain && !isBounding(boss)) return SIGN_AGAIN_STEPS
  return boss.chosen <= ALL_ATTACKS.length ? NEW_SIGN_STEPS : SIGN_STEPS
}

/** How much lower it makes itself, from 0 to 1, before it jumps. */
export const crouch = (boss: Boss) => {
  const jumps = boss.attack === "leap" || isBounding(boss)
  if (boss.act !== "sign" || !jumps) return 0
  const down = Math.min(1, 1.6 * (1 - boss.stepsLeft / signSteps(boss)))
  return CROUCH * down * down * (3 - 2 * down)
}

/** Where its eye is in the field: it comes down as it crouches. */
export const eyeHeight = (boss: Boss) =>
  boss.y + BOSS.reach - (BOSS.reach - EYE.y) * (1 - crouch(boss))

/** It opens its eye wide as it gives a sign, and can be hit there then. */
const hitsEye = ({ y }: Vector, boss: Boss) =>
  boss.act === "sign" &&
  Math.abs(y - eyeHeight(boss)) < EYE.reach * (1 - crouch(boss))

export const damageOf = (bullet: Vector, boss: Boss) =>
  hitsEye(bullet, boss) ? EYE_DAMAGE : 1

/** At half its health or below, it does two attacks in a row, and rests less. */
export const isAngry = ({ health }: Boss) => health <= BOSS.health / 2

/** Whether so little of it is left that it is about to break. */
export const isBreaking = ({ health }: Boss) => health <= BOSS.health / 4

/** For how many more steps it looks in from above, or 0. */
export const peeksFor = ({ act, stepsLeft }: Boss) =>
  act === "enter" ? Math.max(0, stepsLeft - ENTER_STEPS) : 0

const peek = (boss: Boss, left: number) => {
  const come = Math.min(1, (PEEK.steps - left) / PEEK.comes)
  const stay = Math.max(0, Math.min(1, (left - PEEK.gone) / PEEK.goes))
  const y = HIGH_UP + (PEEK.y - HIGH_UP) * Math.min(1 - (1 - come) ** 2, stay)
  return { ...boss, y }
}

const enter = (boss: Boss): Boss => {
  const stepsLeft = boss.stepsLeft - 1
  const left = peeksFor({ ...boss, stepsLeft })
  if (left > 0) return peek({ ...boss, stepsLeft }, left)
  const height = Math.max(0, stepsLeft - LANDED_STEPS) * ENTER_SPEED
  const y = Math.max(HIGH_UP, FLOOR - BOSS.reach - height)
  return { ...boss, y, stepsLeft, act: stepsLeft === 0 ? "rest" : "enter" }
}

/** The other way than the first time. */
const beginAgain = (boss: Boss): Boss => ({
  ...boss,
  act: "sign",
  isSecond: true,
  isAgain: true,
  stepsLeft: signSteps({ ...boss, isAgain: true }),
  facing: boss.facing === 1 ? -1 : 1,
})

const rest = (boss: Boss): Boss => ({
  ...boss,
  act: "rest",
  isSecond: false,
  isAgain: false,
  stepsLeft: isAngry(boss) ? ANGRY_REST_STEPS : REST_STEPS,
})

/** As it gets angry it roars, unless it is rolling or leaping. */
export const loseHealth = (boss: Boss, damage: number): Boss => {
  const struck = { ...boss, health: Math.max(0, boss.health - damage) }
  const turnsAngry = isAngry(struck) && !isAngry(boss)
  const isMoving = boss.act === "attack" && boss.attack !== "stones"
  return turnsAngry && !isMoving
    ? { ...rest(struck), stepsLeft: ROAR_STEPS }
    : struck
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

/**
 * Each once, in any order, and then all of them again. Never one twice, and no
 * roll below a player who is up on a platform if there is anything else.
 */
const chooseAttack = (boss: Boss, isUp: boolean): Boss => {
  const left = boss.toCome.length > 0 ? boss.toCome : ALL_ATTACKS
  const others = left.filter((each) => each !== boss.attack)
  const useful = others.filter((each) => !isUp || each !== "roll")
  const choice = useful.length > 0 ? useful : others
  const { value, random } = randomBelow(boss.random, choice.length)
  const attack = choice[value]
  const toCome = left.filter((each) => each !== attack)
  return { ...boss, attack, chosen: boss.chosen + 1, toCome, random }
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

/** The same again as often as another, but for stones: twice, they are dull. */
const follow = (boss: Boss, playerX: number, isUp: boolean): Boss => {
  const { value, random } = randomBelow(boss.random, 2)
  const next = { ...boss, random }
  return value === 0 && boss.attack !== "stones"
    ? beginAgain(next)
    : { ...beginSign(chooseAttack(next, isUp), playerX), isSecond: true }
}

const roll = (boss: Boss): Boss => {
  const speed = Math.min(ROLL_SPEED, boss.speed + ROLL_GAIN)
  const rolled = {
    ...boss,
    speed,
    x: betweenWalls(boss.x + boss.facing * speed, BOSS.reach),
  }
  return rolled.x === boss.x ? rest(boss) : rolled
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
  const wall = boss.facing === 1 ? FIELD.width - BOSS.reach : BOSS.reach
  const stepsLeft = boss.stepsLeft - 1
  const progress = 1 - (stepsLeft % BOUND_STEPS) / BOUND_STEPS
  const bounded = {
    ...boss,
    stepsLeft,
    // Counted back from the wall, so that it ends right at it.
    x: wall - (boss.facing * BOUND_LENGTH * stepsLeft) / BOUND_STEPS,
    y: FLOOR - BOSS.reach - BOUND_HEIGHT * 4 * progress * (1 - progress),
  }
  return stepsLeft === 0 ? rest(bounded) : bounded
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
  return stepsLeft === 0 ? rest(leapt) : leapt
}

const waitForStones = (boss: Boss): Boss =>
  boss.stepsLeft > 0 ? { ...boss, stepsLeft: boss.stepsLeft - 1 } : rest(boss)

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

const attackSteps = (boss: Boss) => {
  if (boss.attack === null) return 0
  // About to break, it doesn't wait until its stones have fallen.
  const isHasty = boss.attack === "stones" && isBreaking(boss)
  return isHasty ? HASTY_STONES_STEPS : ATTACK_STEPS[boss.attack]
}

const beginAttack = (boss: Boss): Boss => ({
  ...boss,
  act: "attack",
  speed: 0,
  stepsLeft: attackSteps(boss),
})

/** What it does next. It begins nothing if there is no player to fight. */
export const stepBoss = (
  boss: Boss,
  playerX: number | null,
  /** The player is on a platform. */
  isUp = false,
): Boss => {
  if (boss.act === "enter") return enter(boss)
  if (boss.act === "attack") {
    const next = attack(boss)
    const isDone = boss.isSecond || !isAngry(next)
    return playerX === null || next.act === "attack" || isDone
      ? next
      : follow(next, playerX, isUp)
  }
  if (playerX === null) return boss.act === "sign" ? rest(boss) : boss
  const goesOn = { ...boss, stepsLeft: boss.stepsLeft - 1 }
  if (boss.act === "rest") {
    return boss.stepsLeft > 0
      ? goesOn
      : beginSign(chooseAttack(boss, isUp), playerX)
  }
  return boss.stepsLeft > 0
    ? aim(goesOn, playerX)
    : attack(beginAttack(aim(boss, playerX)))
}

export const hasLoosened = (before: Boss, now: Boss) =>
  before.act === "sign" && now.act === "attack" && now.attack === "stones"

export const hasSlammed = (before: Boss, now: Boss) =>
  before.act === "attack" && before.attack === "leap" && now.act !== "attack"

export const hasEntered = (before: Boss, now: Boss) =>
  before.act === "enter" && now.stepsLeft === LANDED_STEPS

export const hasCrashed = (before: Boss, now: Boss) =>
  before.act === "attack" && before.attack === "roll" && now.act !== "attack"

/** Whether it has just touched the floor between two bounds, or after them. */
export const hasBounced = (before: Boss) =>
  before.act === "attack" &&
  isBounding(before) &&
  before.stepsLeft % BOUND_STEPS === 1
