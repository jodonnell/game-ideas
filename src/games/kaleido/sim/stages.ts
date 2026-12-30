/*
 * A run is a row of stages, and between two of them the mirror cracks. All that
 * happens is counted in beats, of a whole number of steps each.
 */

export const STAGE_BEATS = 24

type Stage = Readonly<{
  /** How many steps a beat takes. */
  beatSteps: number
  /** How far shapes come in a step, in units of the field. */
  speed: number
}>

const STAGES: readonly Stage[] = [
  { beatSteps: 28, speed: 2.8 },
  { beatSteps: 27, speed: 2.8 },
  { beatSteps: 26, speed: 2.8 },
  { beatSteps: 25, speed: 3.1 },
  { beatSteps: 24, speed: 3.5 },
  { beatSteps: 23, speed: 3.9 },
  { beatSteps: 22, speed: 4.4 },
]

/** The last one goes on and on. */
export const stageAt = (stage: number): Stage =>
  STAGES[Math.min(stage, STAGES.length - 1)]

/** The step of a run in which a stage begins. */
export const stageStart = (stage: number): number =>
  stage === 0
    ? 0
    : stageStart(stage - 1) + STAGE_BEATS * stageAt(stage - 1).beatSteps

/** In which stage a step is, and how many beats into it. */
export const beatAt = (step: number): { stage: number; beat: number } => {
  let stage = 0
  let left = step
  for (;;) {
    const { beatSteps } = stageAt(stage)
    if (left < STAGE_BEATS * beatSteps) return { stage, beat: left / beatSteps }
    left -= STAGE_BEATS * beatSteps
    stage += 1
  }
}
