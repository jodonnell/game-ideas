import { CUES } from "../sim/course"
import { BEATS_PER_BAR } from "../sim/score"
import { ramp, smooth } from "./shapes"

/** There is time to look back only if nothing else comes for so many beats. */
const QUIET = 4
/** From this bar on, they only look at the king. */
const FACES_HIM = 74
const TURNS = 0.3
/** How soon after what they got past, and for how long, in beats */
const WAITS = 0.7
const LASTS = 1.7

/** The beats at which they look back over their shoulder */
const GLANCES = CUES.slice(1).flatMap((next, i) => {
  const { until } = CUES[i]
  return next.at - until >= QUIET && next.at < FACES_HIM * BEATS_PER_BAR
    ? [until + WAITS]
    : []
})

/** How far they have turned to look back, from 0 to 1. Nobody must be seen then. */
export const glanceAt = (beat: number) => {
  const from = GLANCES.findLast((at) => at <= beat)
  if (from === undefined) return 0
  const ends = from + LASTS
  return smooth(
    ramp(beat, from, from + TURNS) * (1 - ramp(beat, ends - TURNS, ends)),
  )
}

/** Those who hide from it are all there before it, and all there again after it. */
export const daresAt = (beat: number) =>
  Math.max(
    0,
    ...GLANCES.map(
      (from) =>
        ramp(beat, from - 1.6, from - 1.2) *
        (1 - ramp(beat, from + LASTS + 1.6, from + LASTS + 2)),
    ),
  ) *
  (1 - glanceAt(beat))
