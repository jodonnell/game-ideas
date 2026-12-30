import { playSound } from "@/src/session/sound"
import { isAngry } from "../sim/boss"
import { isBreaking } from "./boss"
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

/** A pounding mill, that goes faster once the boss is angry. */
export const createMusic = () => {
  let beat = 0
  let stepsLeft = 0

  const playBeat = (angry: boolean) => {
    const bar = Math.floor(beat / 8) % 4
    const place = beat % 8
    const bass = BASS[bar][place]
    if (bass !== null) {
      const pitch = pitchOf(bass)
      playSound({
        from: pitch,
        to: pitch,
        seconds: 0.17,
        wave: "sawtooth",
        volume: 0.075,
      })
    }
    if (place % 4 === 0 || (angry && place % 2 === 0)) {
      playSound({ from: 150, to: 38, seconds: 0.16, wave: "sine", volume: 0.3 })
    }
    if (place % 4 === 2) {
      playSound({
        from: 1900,
        to: 700,
        seconds: 0.05,
        wave: "square",
        volume: 0.025,
      })
    }
    const note = TUNE[bar][place]
    if (angry && note !== null) {
      const pitch = pitchOf(note + 12)
      playSound({
        from: pitch,
        to: pitch,
        seconds: 0.2,
        wave: "square",
        volume: 0.03,
      })
    }
  }

  return {
    /** It begins as the boss is awake, and is silent once one is beaten. */
    step({ boss, player, stopped }: State) {
      const isOver = boss.health === 0 || player.health === 0
      if (isOver || stopped > 0 || boss.act === "enter") return
      stepsLeft -= 1
      if (stepsLeft > 0) return
      const angry = isAngry(boss)
      const pace = isBreaking(boss) ? "breaking" : angry ? "angry" : "calm"
      stepsLeft = PACE[pace]
      playBeat(angry)
      beat += 1
    },
  }
}
