import { BEATS_PER_BAR } from "../sim/score"
import { FIELD } from "@/src/sim/field"
import { CUES } from "../sim/course"
import { beatAt, stepAt } from "../sim/tempo"
import { mix } from "./shapes"

/** How far the runner gets in a beat, so that they are faster as the music is. */
export const BEAT_WIDTH = 200
/** Where the ground is, and where the runner is on it. */
export const GROUND = 572
export const RUNNER_X = 300
export const RUNNER_SIZE = 1.62
/** The room that is left for someone who slides. Nobody can stand in it. */
export const CLEARANCE = 66 * RUNNER_SIZE
/** Where the spoon meets something: so far before the runner, and so high. */
export const REACH = 95 * RUNNER_SIZE
export const CHEST = GROUND - 70 * RUNNER_SIZE
/** The only things in this colour are those to look out for. */
export const DANGER = 0xfff3d8
/** And the only cracks in this one are in what the spoon can break. */
export const WEAK = 0xffb52e
/** What the crockery of the mountain is made of. */
const POTS = [0xc8643c, 0x4f8f8a, 0xa98bd0]
/** What they throw in the chase must be seen before a hall that is ablaze. */
const CHINA = 0xe9e2f6
export const potColor = (cue: number) =>
  CUES[cue].at >= 49 * BEATS_PER_BAR ? CHINA : POTS[cue % POTS.length]
export const FIELD_MIDDLE = { x: FIELD.width / 2, y: FIELD.height / 2 }
/** What is drawn beyond the edges of the field, for when it shakes. */
export const MARGIN = 90
export const RIGHT = FIELD.width + MARGIN

/**
 * Of the time that is left to act after the moment itself, so much is over as they
 * meet it. The rest is mercy: if it were shown, they would only act later.
 */
const SHOWN = 0.8
/** The beat in which a cue is met by someone who does nothing. */
export const MET_AT: readonly number[] = CUES.map(({ at, closes }) =>
  beatAt(mix(stepAt(at), closes, SHOWN)),
)
