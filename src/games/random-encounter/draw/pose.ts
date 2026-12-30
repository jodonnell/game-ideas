import type { Vector } from "@/src/sim/input"
import type { Pen } from "./pen"

/** Where the parts of a body are, from between the feet, facing right. */
export type Pose = Readonly<{
  hipX: number
  hipY: number
  /** How far the back leans forwards, in radians. */
  lean: number
  /** How far the head leans forwards from there. */
  nod: number
  /** The hand and foot nearer to us, and those behind. */
  handX: number
  handY: number
  handBackX: number
  handBackY: number
  footX: number
  footY: number
  footBackX: number
  footBackY: number
  /** Where what is held in the hand points: 0 is forwards, up is more. */
  tool: number
  /** How far the whole body is turned over backwards. */
  roll: number
  /** How tall it is drawn, against 1. It gets as much thinner. */
  stretch: number
}>

/** What a pose depends on besides who it is and what they do */
export type Mood = Readonly<{
  /** Steps gone by, for all that sways. */
  clock: number
  /** How far they have walked. */
  walked: number
  /** Which light blow in a row it is, from 1. */
  lights: number
  /** Their side has won. */
  hasWon: boolean
  /** The next battle is there, and they aren't ready. */
  isStartled: boolean
  /** They will jump as soon as they can. */
  isAboutToJump: boolean
}>

export const STAND: Pose = {
  hipX: 0,
  hipY: 40,
  lean: 0.08,
  nod: 0,
  handX: 24,
  handY: 56,
  handBackX: 12,
  handBackY: 52,
  footX: 14,
  footY: 0,
  footBackX: -14,
  footBackY: 0,
  tool: 1,
  roll: 0,
  stretch: 1,
}

const KEYS = Object.keys(STAND) as (keyof Pose)[]

/** Some of the way from one pose to another. */
export const mix = (from: Pose, to: Pose, share: number): Pose => {
  const mixed = { ...to }
  for (const key of KEYS) mixed[key] = from[key] + (to[key] - from[key]) * share
  return mixed
}

/** The feet of a pose, stepping. A whole turn of `phase` is two steps. */
export const stride = (phase: number, length: number): Partial<Pose> => ({
  footX: Math.cos(phase) * length,
  footY: Math.max(0, -Math.sin(phase)) * length * 0.55,
  footBackX: -Math.cos(phase) * length,
  footBackY: Math.max(0, Math.sin(phase)) * length * 0.55,
  hipY: STAND.hipY + Math.abs(Math.sin(phase)) * 4,
})

export const shoulderOf = ({ hipX, hipY, lean }: Pose, back: number) => ({
  x: hipX + Math.sin(lean) * back,
  y: hipY + Math.cos(lean) * back,
})

/** How an arm or a leg is made. */
type Limb = Readonly<{
  /** How long each half of it is. */
  half: number
  /** Which way it bends: 1 or -1. */
  bend: number
  width: number
}>

/** An arm or a leg, bent as much as it must be to get there. */
export const drawLimb = (
  pen: Pen,
  from: Vector,
  to: Vector,
  { half, bend, width }: Limb,
  color: string,
): void => {
  const x = to.x - from.x
  const y = to.y - from.y
  const length = Math.max(1, Math.hypot(x, y))
  const out = Math.sqrt(Math.max(0, half * half - (length * length) / 4))
  pen.bar(
    width,
    color,
    [from.x, from.y],
    [
      from.x + x / 2 + (-y / length) * out * bend,
      from.y + y / 2 + (x / length) * out * bend,
    ],
    [to.x, to.y],
  )
}
