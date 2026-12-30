import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { begin, type State } from "@/src/games/conspiracy/sim/rules"
import { createPerformer } from "@/src/games/conspiracy/sound/performer"
import { STEPS_PER_SECOND } from "@/src/sim/pace"

const { heard, audio } = vi.hoisted(() => ({
  heard: [] as { at: number; time: number }[],
  audio: { currentTime: 0, state: "running", resume() {}, suspend() {} },
}))
vi.mock("@/src/games/conspiracy/sound/orchestra", () => ({
  createOrchestra: () => ({
    play: ({ at }: { at: number }, time: number) => heard.push({ at, time }),
    prepare() {},
    stop() {},
  }),
}))

const noteAt = (at: number): State["notes"][number] => ({
  at,
  steps: 10,
  pitches: [60],
  force: 1,
  voice: "jump",
  isWritten: true,
})
const stateAt = (steps: number, notes: State["notes"]): State => ({
  ...begin(1),
  steps,
  notes,
})

beforeEach(() => {
  heard.length = 0
  audio.currentTime = 5
  audio.state = "running"
  vi.stubGlobal("window", { addEventListener() {} })
  vi.stubGlobal("document", { addEventListener() {} })
  vi.stubGlobal(
    "AudioContext",
    vi.fn(function () {
      return audio
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

describe("the performer", () => {
  it("plays a note of the first step, before anything was drawn", () => {
    createPerformer().onStep(stateAt(1, [noteAt(1)]))
    expect(heard).toHaveLength(1)
  })

  it("keeps notes apart as the player is taken back to an earlier step", () => {
    const performer = createPerformer()
    performer.onStep(stateAt(600, []))
    performer.onStep(stateAt(300, [noteAt(300), noteAt(330)]))
    const [first, second] = heard
    expect(second.time - first.time).toBeCloseTo(30 / STEPS_PER_SECOND)
  })

  it("plays what was just pressed as soon as the browser lets it", () => {
    const performer = createPerformer()
    const notes = [noteAt(10)]
    audio.state = "suspended"
    performer.onStep(stateAt(10, notes))
    expect(heard).toHaveLength(0)
    audio.state = "running"
    performer.onStep(stateAt(13, notes))
    expect(heard).toHaveLength(1)
  })

  it("leaves out what was long ago as the sound comes back", () => {
    const performer = createPerformer()
    const notes = [noteAt(10), noteAt(200)]
    audio.state = "suspended"
    performer.onStep(stateAt(10, notes))
    audio.state = "running"
    performer.onStep(stateAt(200, notes))
    expect(heard.map(({ at }) => at)).toEqual([200])
  })
})
