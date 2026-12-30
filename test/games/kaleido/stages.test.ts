import { describe, expect, it } from "vitest"
import {
  BAR_BEATS,
  beatAt,
  stageAt,
  stageStart,
} from "@/src/games/kaleido/sim/stages"
import { STEPS_PER_SECOND } from "@/src/sim/pace"

const STAGES = Array.from({ length: 12 }, (_, i) => i)

describe("the stages", () => {
  it("each begin where the one before ends", () => {
    expect(stageStart(0)).toBe(0)
    for (const stage of STAGES) {
      expect(stageStart(stage + 1) - stageStart(stage)).toBe(
        stageAt(stage).bars * BAR_BEATS * stageAt(stage).beatSteps,
      )
    }
  })

  it("each last about ten seconds, but for a shorter first one", () => {
    expect(stageStart(1)).toBeLessThan(stageStart(2) - stageStart(1))
    for (const stage of STAGES.slice(1)) {
      const steps = stageStart(stage + 1) - stageStart(stage)
      expect(Math.round(steps / STEPS_PER_SECOND)).toBeGreaterThanOrEqual(8)
      expect(Math.round(steps / STEPS_PER_SECOND)).toBeLessThanOrEqual(12)
    }
  })

  it("never get slower, neither the beat nor the shapes", () => {
    for (const stage of STAGES) {
      const [now, next] = [stageAt(stage), stageAt(stage + 1)]
      expect(next.beatSteps).toBeLessThanOrEqual(now.beatSteps)
      expect(next.speed).toBeGreaterThanOrEqual(now.speed)
    }
  })

  it("know the stage and the beat of each step", () => {
    const { beatSteps } = stageAt(0)
    expect(beatAt(0)).toEqual({ stage: 0, beat: 0 })
    expect(beatAt(beatSteps * 1.5)).toEqual({ stage: 0, beat: 1.5 })
    expect(beatAt(stageStart(1) - 1).stage).toBe(0)
    expect(beatAt(stageStart(1))).toEqual({ stage: 1, beat: 0 })
    expect(beatAt(stageStart(9) + stageAt(9).beatSteps)).toEqual({
      stage: 9,
      beat: 1,
    })
  })
})
