import type { Cue } from "../sim/course"
import { stepAt } from "../sim/tempo"
import { SPAT_AT } from "../sound/arrangement"
import { BEAT_WIDTH, REACH } from "./place"
import { mix, ramp, smooth } from "./shapes"

/** What a hit does to the runner, in one moment. */
export type Mishap = Readonly<{
  /** How far up and to the right it takes them. */
  height?: number
  aside?: number
  /** How far they have turned, in radians. */
  spin?: number
  /** From 0, when they are as tall as ever, to 1, when they are flat. */
  squash?: number
  /** From 0 to 1, when they are thin as paper, seen from the side. */
  thin?: number
  isGone?: boolean
  /** How much they are off their feet, and how much they wave their arms. */
  tumbles?: number
  flails?: number
}>

const TURN = 2 * Math.PI

/** Flat as a cake, until something lets go of them, and then wobbling a bit. */
const flatten = (time: number, from: number, free: number): Mishap | null => {
  const back = ramp(time, free, free + 20)
  if (back === 1) return null
  return {
    squash:
      0.66 * smooth(ramp(time, from - 1, from + 3)) * (1 - back) -
      0.34 * Math.sin(TAU_AND_HALF * back) * (1 - back),
  }
}
const TAU_AND_HALF = 1.5 * TURN

/** The beat at which they run into a wall that is still there. */
const meetsWall = (cue: Cue) => cue.at + (REACH - 22) / BEAT_WIDTH

/**
 * How far the run still goes on, so long after a hit that ends it. What it does to
 * them has to be over by then, but the world mustn't stop dead or start anew.
 */
export const runsOn = (
  cue: Cue,
  hit: number,
  since: number,
  /** In how many steps it comes to rest */
  within: number,
) => {
  let far = 24
  while (far < 120 && mishapAt(cue, hit, hit + far)) far += 1
  const slows = Math.max(1, within / far)
  return far * (1 - (1 - ramp(since, 0, within)) ** slows)
}

/** What something does to them that hit them at a step, or null once it is over. */
export const mishapAt = (
  cue: Cue,
  hit: number,
  time: number,
): Mishap | null => {
  const until = stepAt(cue.until)
  switch (cue.kind) {
    case "mouth":
    case "chasm": {
      // It takes them in, chews on them, and spits them out.
      const share = ramp(time, hit, stepAt(cue.until + 0.2))
      const flight = ramp(share, SPAT_AT, 1)
      if (share === 1) return null
      return {
        height:
          flight === 0
            ? -900 * Math.min(share, 0.07)
            : mix(-70, 0, flight) + 560 * flight * (1 - flight),
        aside: 75 * ramp(share, 0, 0.07) * (1 - flight),
        spin: -2 * TURN * flight ** 0.8,
        tumbles: 1 - ramp(flight, 0.85, 1),
        isGone: share >= 0.07 && flight === 0,
      }
    }
    case "sleeper": {
      // Up from his belly, and once more
      const first = ramp(time, hit + 5, mix(hit, until, 0.62))
      const second = ramp(time, mix(hit, until, 0.62), until + 4)
      if (second === 1) return null
      const isUp = first > 0 && second === 0
      return {
        height:
          44 +
          118 * Math.sin(Math.PI * first) +
          30 * Math.sin(Math.PI * second) -
          44 * (first === 0 ? 1 - ramp(time, hit, hit + 5) : second),
        spin: -2 * TURN * smooth(first),
        squash: isUp ? 0 : 0.3 * Math.sin(Math.PI * ramp(time, hit, hit + 9)),
        tumbles: 1 - ramp(second, 0.7, 1),
        flails: 1,
      }
    }
    case "hand": {
      // It holds them up, shakes them in case they rattle, and throws them away.
      const lets = stepAt(cue.until - 0.55)
      const lifts = smooth(ramp(time, hit + 2, hit + 16))
      const flight = ramp(time, lets, until + 10)
      if (flight === 1) return null
      const shakes = 0.5 * Math.sin(((time - hit) / (lets - hit)) * 3 * TURN)
      return {
        height:
          mix(84 * lifts, 0, flight ** 2) + 60 * Math.sin(Math.PI * flight),
        spin: flight === 0 ? shakes * lifts : -TURN * smooth(flight),
        tumbles: 1 - ramp(flight, 0.8, 1),
        flails: 1,
      }
    }
    case "roller":
      return flatten(time, hit + 5, until - 6)
    case "brow":
    case "fist":
      return flatten(time, hit, until)
    case "bats": {
      const share = ramp(time, hit, until + 12)
      return share === 1 ? null : { flails: 1 - ramp(share, 0.85, 1) }
    }
    case "fork": {
      // Picked up by the coat, and let down again
      const lets = stepAt(cue.until - 0.1)
      const falls = ramp(time, lets, lets + 12)
      if (falls === 1) return null
      const up = 62 * smooth(ramp(time, hit, lets))
      return {
        height: up * (1 - falls ** 2),
        spin: 0.22 * Math.sin((time - hit) * 0.3) * (1 - falls),
        tumbles: 1 - falls,
        flails: 1 - falls,
      }
    }
    case "wall": {
      const met = stepAt(meetsWall(cue))
      const back = ramp(time, met + 16, met + 40)
      if (back === 1) return null
      return {
        thin:
          0.74 * ramp(time, met - 1, met + 2) * (1 - back) -
          0.3 * Math.sin(TAU_AND_HALF * back) * (1 - back),
        flails: 1 - back,
      }
    }
    case "pot":
    case "boulder":
    case "king": {
      const share = ramp(time, hit, hit + 32)
      if (share === 1) return null
      return {
        height: 52 * Math.sin(Math.PI * share),
        spin: -TURN * smooth(share),
        tumbles: 1 - ramp(share, 0.8, 1),
      }
    }
  }
}
