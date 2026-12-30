import { FIELD } from "@/src/sim/field"
import { CUES } from "../sim/course"
import { beatAt } from "../sim/tempo"

/** How far the runner gets in a beat, so that they are faster as the music is. */
export const BEAT_WIDTH = 190
/** Where the ground is, and where the runner is on it. */
export const GROUND = 548
export const RUNNER_X = 330
export const RUNNER_SIZE = 1.18
/** The only things in this colour are those to look out for. */
export const DANGER = 0xfff3d8
/** What is drawn beyond the edges of the field, for when it shakes. */
export const MARGIN = 90
export const RIGHT = FIELD.width + MARGIN

/** The beat in which a cue is met by someone who does nothing. */
export const MET_AT: readonly number[] = CUES.map((cue) => beatAt(cue.closes))
