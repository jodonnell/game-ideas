import { playSound } from "@/src/session/sound"
import { isAngry, isBreaking } from "../sim/boss"
import type { State } from "../sim/rules"

/** Steps from one note to the next, eight to a bar. */
const PACE = { calm: 13, angry: 10, breaking: 8 } as const

/** Notes as halftones above the lowest A, or null for a rest. */
const BASS = [
  [0, null, 0, 0, null, 0, 3, null],
  [0, null, 0, 0, null, 0, 5, 6],
  [-4, null, -4, -4, null, -4, 0, null],
  [-5, null, -5, -5, null, -5, -2, -1],
]
const TUNE = [
  [12, null, 15, null, 18, 17, null, 15],
  [12, null, null, 10, 12, null, null, null],
  [20, null, 19, null, 15, 12, null, 15],
  [14, null, 11, null, 7, null, 11, 14],
]
const pitchOf = (halftones: number) => 55 * 2 ** (halftones / 12)

type Mood = keyof typeof PACE

/** Near the end, all of it is a third higher. */
const RAISED = { calm: 0, angry: 0, breaking: 3 } as const
/** It makes way for the sound of a sign. */
const HUSHED = 0.45

/** A pounding mill. It gets a tune once the boss is angry. */
export const createMusic = () => {
  let beat = 0
  let stepsLeft = 0

  const playBeat = (mood: Mood, loudness: number) => {
    const bar = Math.floor(beat / 8) % 4
    const place = beat % 8
    const hold = (
      halftones: number,
      seconds: number,
      wave: OscillatorType,
      volume: number,
    ) => {
      const pitch = pitchOf(halftones + RAISED[mood])
      const sound = { from: pitch, to: pitch, seconds, wave }
      playSound({ ...sound, volume: volume * loudness })
    }
    const bass = BASS[bar][place]
    if (bass !== null) hold(bass, 0.17, "sawtooth", 0.075)
    const isPounding =
      place % 4 === 0 ||
      (mood === "angry" && place % 2 === 0) ||
      (mood === "breaking" && place !== 7)
    if (isPounding) {
      const volume = (mood === "breaking" ? 0.24 : 0.3) * loudness
      playSound({ from: 150, to: 38, seconds: 0.16, wave: "sine", volume })
    }
    if (place % 4 === 2) {
      const volume = 0.025 * loudness
      playSound({ from: 1900, to: 700, seconds: 0.05, wave: "square", volume })
    }
    const note = TUNE[bar][place]
    if (note === null) return
    if (mood === "calm") {
      // Only hummed, and not at first: the tune is still to come.
      if (beat >= 32 && place % 4 === 0) hold(note, 0.6, "sine", 0.07)
      return
    }
    hold(note + 12, 0.2, "square", 0.03)
    if (mood === "breaking") hold(note + 24, 0.24, "triangle", 0.05)
  }

  return {
    /** It begins as the boss is awake, and is silent once one is beaten. */
    step({ boss, player, stopped }: State) {
      const isOver = boss.health === 0 || player.health === 0
      if (isOver || stopped > 0 || boss.act === "enter") return
      stepsLeft -= 1
      if (stepsLeft > 0) return
      const mood = isBreaking(boss)
        ? "breaking"
        : isAngry(boss)
          ? "angry"
          : "calm"
      stepsLeft = PACE[mood]
      playBeat(mood, boss.act === "sign" ? HUSHED : 1)
      beat += 1
    },
  }
}
