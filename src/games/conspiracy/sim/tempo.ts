import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { BARS, BEATS_PER_BAR } from "./score"

/** From which bar on it has how many beats in a minute: it goes evenly between. */
const TEMPI = [
  { bar: 1, from: 52, to: 52 },
  { bar: 2, from: 100, to: 112 },
  { bar: 26, from: 112, to: 144 },
  // Più vivo
  { bar: 50, from: 158, to: 196 },
  { bar: 74, from: 200, to: 212 },
  { bar: BARS + 1, from: 212, to: 212 },
] as const

const beatsPerMinute = (beat: number): number => {
  const bar = beat / BEATS_PER_BAR + 1
  const i = TEMPI.findLastIndex((each) => each.bar <= bar)
  const { bar: begins, from, to } = TEMPI[i]
  const ends = TEMPI[i + 1]?.bar ?? Infinity
  return from + ((to - from) * (bar - begins)) / (ends - begins)
}

/** The step at which each beat begins. Within one, the tempo stays the same. */
const BEAT_STEPS = [0]
for (let beat = 0; beat <= BARS * BEATS_PER_BAR; beat += 1) {
  const steps = (60 * STEPS_PER_SECOND) / beatsPerMinute(beat + 0.5)
  BEAT_STEPS.push(BEAT_STEPS[beat] + steps)
}
const LAST = BEAT_STEPS.length - 2

/** The step at which a beat falls. It is seldom a whole number. */
export const stepAt = (beat: number): number => {
  const whole = Math.max(0, Math.min(LAST, Math.floor(beat)))
  const from = BEAT_STEPS[whole]
  return from + (beat - whole) * (BEAT_STEPS[whole + 1] - from)
}

/** How many beats have gone by at a step. */
export const beatAt = (step: number): number => {
  let low = 0
  let high = LAST
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (BEAT_STEPS[middle] <= step) low = middle
    else high = middle - 1
  }
  const from = BEAT_STEPS[low]
  return low + (step - from) / (BEAT_STEPS[low + 1] - from)
}
