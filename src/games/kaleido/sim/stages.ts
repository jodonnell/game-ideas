/*
 * A run is a row of stages, and between two of them the mirror cracks. All that
 * happens is counted in beats, of a whole number of steps each.
 */

export const BAR_BEATS = 4

type Stage = Readonly<{
  bars: number
  /** How many steps a beat takes. */
  beatSteps: number
  /** How far shapes come in a step, in units of the field. */
  speed: number
}>

// In the first the player is alone. It is over in a breath, and nothing comes in it, as
// the game is about what comes after.
const STAGES: readonly Stage[] = [
  { bars: 0.5, beatSteps: 28, speed: 2.7 },
  { bars: 6, beatSteps: 28, speed: 2.7 },
  { bars: 6, beatSteps: 26, speed: 2.8 },
  { bars: 6, beatSteps: 26, speed: 3.1 },
  { bars: 6, beatSteps: 24, speed: 3.5 },
  { bars: 6, beatSteps: 24, speed: 3.9 },
  { bars: 6, beatSteps: 22, speed: 4.2 },
]

/** The last one goes on and on. */
export const stageAt = (stage: number): Stage =>
  STAGES[Math.min(stage, STAGES.length - 1)]

/** How many steps a stage lasts. */
const lengthOf = (stage: number) => {
  const { bars, beatSteps } = stageAt(stage)
  return bars * BAR_BEATS * beatSteps
}

/** The step of a run in which a stage begins. */
export const stageStart = (stage: number): number =>
  stage === 0 ? 0 : stageStart(stage - 1) + lengthOf(stage - 1)

/** In which stage a step is, and how many beats into it. */
export const beatAt = (step: number): { stage: number; beat: number } => {
  let stage = 0
  let left = step
  for (;;) {
    const length = lengthOf(stage)
    if (left < length) return { stage, beat: left / stageAt(stage).beatSteps }
    left -= length
    stage += 1
  }
}
