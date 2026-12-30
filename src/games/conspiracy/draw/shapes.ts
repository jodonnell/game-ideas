import type { Vector } from "@/src/sim/input"

/** Numbers from 0 to 1 that look random, and are the same for the same place. */
export const scatter = (place: number, salt = 0) => {
  const value = Math.sin(place * 127.1 + salt * 311.7) * 43758.5453
  return value - Math.floor(value)
}

export const clamp = (value: number, low = 0, high = 1) =>
  Math.max(low, Math.min(high, value))

export const mix = (from: number, to: number, share: number) =>
  from + (to - from) * share

/** Goes evenly from 0 at `from` to 1 at `to`, and stays there. */
export const ramp = (value: number, from: number, to: number) =>
  clamp((value - from) / (to - from))

export const smooth = (share: number) => share * share * (3 - 2 * share)

/** Goes to 1 and a bit further, and comes back to it. */
export const overshoot = (share: number) =>
  1 + 2.7 * (share - 1) ** 3 + 1.7 * (share - 1) ** 2

/** 1 on each beat, and then dying away until the next. */
export const pulse = (beat: number, sharpness = 4) =>
  Math.exp(-sharpness * (beat - Math.floor(beat)))

/** A line cut by hand: it goes through the points, but never quite straight. */
export const cut = (
  points: readonly Vector[],
  roughness: number,
  salt: number,
  every = 26,
): number[] => {
  const line: number[] = []
  points.forEach((from, i) => {
    const to = points[i + 1]
    if (!to) {
      line.push(from.x, from.y)
      return
    }
    const pieces = Math.max(
      1,
      Math.round(Math.hypot(to.x - from.x, to.y - from.y) / every),
    )
    for (let piece = 0; piece < pieces; piece += 1) {
      const share = piece / pieces
      const sway = piece === 0 ? 0 : roughness
      const place = i * 31 + piece + salt * 7.7
      line.push(
        mix(from.x, to.x, share) + sway * (scatter(place, 1) - 0.5),
        mix(from.y, to.y, share) + sway * (scatter(place, 2) - 0.5),
      )
    }
  })
  return line
}

/** The joint between two bones that go from one place to another. */
export const jointBetween = (
  from: Vector,
  to: Vector,
  upper: number,
  lower: number,
  side: 1 | -1,
): Vector => {
  const reach = Math.hypot(to.x - from.x, to.y - from.y)
  const length = clamp(reach, 1, upper + lower - 0.1)
  const along = (upper ** 2 - lower ** 2 + length ** 2) / (2 * length)
  const aside = side * Math.sqrt(Math.max(0, upper ** 2 - along ** 2))
  const x = (to.x - from.x) / (reach || 1)
  const y = (to.y - from.y) / (reach || 1)
  return {
    x: from.x + x * along - y * aside,
    y: from.y + y * along + x * aside,
  }
}
