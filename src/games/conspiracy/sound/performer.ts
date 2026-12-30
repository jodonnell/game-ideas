import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { HEARD_FROM, heardAt, type State } from "../sim/rules"
import { createOrchestra } from "./orchestra"

/**
 * By how much sound comes after the step it belongs to, in seconds. What the
 * player does is heard as soon as it can be, which is about this much later, and
 * so the orchestra waits for it.
 */
const BEHIND = 0.01
/** Further apart than this, there was a stall, and the sound begins afresh. */
const STALL = 0.05
/** How much of a small difference is made up for in a frame. */
const CATCH_UP = 0.04
/** When the run is heard again, notes are given to the orchestra so early. */
const AHEAD_STEPS = 8
/** A browser takes a moment to wake the sound. What is older is left out. */
const TOO_OLD_STEPS = 15

let context: AudioContext | null = null

/** Plays what happens in the rules, in time with their steps. */
export const createPerformer = () => {
  context ??= new AudioContext({ latencyHint: "interactive" })
  const audio = context
  const orchestra = createOrchestra(audio)
  /** A browser keeps it silent until the player has pressed something. */
  const listening = new AbortController()
  const wake = () => void audio.resume()
  for (const event of ["keydown", "mousedown", "pointerup"]) {
    window.addEventListener(event, wake, { signal: listening.signal })
  }
  wake()
  // The steps stop while the page can't be seen, and so does the sound.
  document.addEventListener(
    "visibilitychange",
    () => void (document.hidden ? audio.suspend() : audio.resume()),
    { signal: listening.signal },
  )

  /** The time of the audio clock at step 0, or null before the first step. */
  let begun: number | null = null
  /** How many of the notes were played. */
  let played = 0
  let lastStep = 0
  let again: Readonly<{ notes: State["notes"]; from: number }> | null = null

  const beginAt = (steps: number) =>
    audio.currentTime - steps / STEPS_PER_SECOND

  const play = (
    notes: State["notes"],
    steps: number,
    from: number,
    until = Infinity,
  ) => {
    begun ??= beginAt(steps)
    for (; played < notes.length && notes[played].at < until; played += 1) {
      const note = notes[played]
      if (steps - from - note.at > TOO_OLD_STEPS) continue
      if (audio.state !== "running") return
      const due = begun + BEHIND + (from + note.at) / STEPS_PER_SECOND
      orchestra.play(note, Math.max(audio.currentTime, due))
    }
  }

  return {
    onStep(state: State) {
      if (state.replay === null) {
        // Taken back to an earlier step: what comes after it is heard again.
        if (state.steps < lastStep) {
          played = state.notes.filter(({ at }) => at < state.steps).length
          begun = null
        }
        lastStep = state.steps
        play(state.notes, state.steps, 0)
        return
      }
      if (!again) {
        played = 0
        const until = state.end?.at ?? Infinity
        again = {
          // The farce at the end isn't a part of it.
          notes: state.notes
            .filter(({ at }) => at >= HEARD_FROM && at <= until)
            .toSorted((a, b) => a.at - b.at),
          from: state.replay - HEARD_FROM,
        }
      }
      if (state.overAt !== null) return
      const until = (heardAt(state) ?? 0) + AHEAD_STEPS
      play(again.notes, state.steps, again.from, until)
    },
    /** Keeps the two clocks together. */
    onFrame(steps: number) {
      orchestra.prepare()
      const now = beginAt(steps)
      if (begun === null || Math.abs(now - begun) > STALL) begun = now
      else begun += CATCH_UP * (now - begun)
    },
    stop() {
      listening.abort()
      orchestra.stop()
    },
  }
}
