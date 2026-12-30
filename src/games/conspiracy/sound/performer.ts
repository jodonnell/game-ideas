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

  /** The time of the audio clock at step 0, or null before the first frame. */
  let begun: number | null = null
  /** How many of the notes were played. */
  let played = 0
  let lastStep = 0
  let again: Readonly<{ notes: State["notes"]; from: number }> | null = null

  const play = (notes: State["notes"], from: number, until = Infinity) => {
    for (; played < notes.length && notes[played].at < until; played += 1) {
      if (begun === null || audio.state !== "running") continue
      const note = notes[played]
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
        }
        lastStep = state.steps
        play(state.notes, 0)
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
      play(again.notes, again.from, (heardAt(state) ?? 0) + AHEAD_STEPS)
    },
    /** Keeps the two clocks together. */
    onFrame(steps: number) {
      orchestra.prepare()
      const now = audio.currentTime - steps / STEPS_PER_SECOND
      if (begun === null || Math.abs(now - begun) > STALL) begun = now
      else begun += CATCH_UP * (now - begun)
    },
    stop() {
      listening.abort()
      orchestra.stop()
    },
  }
}
