import { playSound } from "@/src/session/sound"
import { randomBelow, seedRandom } from "@/src/sim/random"
import type { PartId } from "./shapes"

/*
 * The picture makes the music: while it is grey there is none, and each part that
 * is painted brings a voice of its own. No two bars are the same, so that it can
 * go on for long.
 */

/** Five notes that go well together in any order, and their octaves. */
const SCALE = [0, 2, 4, 7, 9]
const pitchOf = (halfTones: number) => 220 * 2 ** (halfTones / 12)
export const noteOf = (step: number) =>
  pitchOf(SCALE[step % SCALE.length] + 12 * Math.floor(step / SCALE.length))

/** In steps of the game. */
export const BEAT = 20
const BEATS_PER_BAR = 6
const BARS_PER_CHORD = 2
/** In half tones from the first note of the scale, with the steps that go with it. */
const CHORDS = [
  { root: 0, third: 4, steps: [0, 2, 3] },
  { root: -3, third: 3, steps: [4, 0, 2] },
  { root: -7, third: 4, steps: [4, 1, 0] },
  { root: -5, third: 4, steps: [1, 3, 2] },
  { root: 0, third: 4, steps: [0, 3, 2] },
  { root: -7, third: 4, steps: [0, 4, 1] },
  { root: -3, third: 3, steps: [2, 4, 0] },
  { root: -5, third: 4, steps: [3, 1, 3] },
] as const

/** A chord that is lower has its bass as it is: small loudspeakers go no deeper. */
const LOWEST = -4

/** Where the melody is, in steps of the scale. */
type Melody = { at: number }

type Beat = Readonly<{
  /** Within the bar, and counted from the beginning. */
  beat: number
  bar: number
  root: number
  /** In half tones above the root: of a sad chord it is lower. */
  third: number
  steps: readonly number[]
  /** Whether something comes, `chance` of all times. */
  does: (chance: number) => boolean
  below: (end: number) => number
  melody: Melody
}>

const VOICES: Readonly<Record<PartId, (beat: Beat) => void>> = {
  // A soft chord for as long as it lasts.
  sky({ beat, bar, root, third }) {
    if (beat !== 0 || bar % BARS_PER_CHORD !== 0) return
    for (const above of [0, 7, 12 + third]) {
      const pitch = pitchOf(root + above)
      playSound({
        from: pitch,
        to: pitch,
        seconds: 4.6,
        swell: 1.4,
        wave: "sine",
        volume: 0.03,
      })
    }
  },
  // Plucked, here and there.
  leaves({ beat, bar, steps, does }) {
    if (!does(bar % 4 === 3 ? 0.25 : 0.6)) return
    const pitch = noteOf(steps[beat % steps.length] + (beat > 2 ? 10 : 5))
    playSound({ from: pitch, to: pitch, seconds: 0.5, volume: 0.028 })
  },
  hill({ beat, bar, root, does }) {
    if (beat !== 0 && !(beat === 3 && bar % 2 === 1 && does(0.6))) return
    const pitch = pitchOf(root < LOWEST ? root : root - 12)
    playSound({ from: pitch, to: pitch, seconds: 1, swell: 0.02, volume: 0.09 })
  },
  // A knock on wood.
  trunk({ beat, does }) {
    if (beat % 3 === 0 || !does(0.55)) return
    const isHigh = beat % 3 === 2
    playSound({
      from: isHigh ? 420 : 300,
      to: isHigh ? 300 : 200,
      seconds: 0.05,
      wave: "sine",
      volume: 0.05,
    })
  },
  walls({ beat, bar, steps, does, below, melody }) {
    // It sings for two bars, and then breathes for one or two.
    if (bar % 4 > 2 || !does([0.9, 0, 0.45, 0.7, 0.1, 0.4][beat])) return
    melody.at = Math.max(5, Math.min(13, melody.at + below(5) - 2))
    if (beat === 0) melody.at = 5 + steps[below(steps.length)]
    const pitch = noteOf(melody.at)
    playSound({
      from: pitch,
      to: pitch,
      seconds: 0.9,
      swell: 0.03,
      wave: "sine",
      volume: 0.055,
    })
  },
  roof({ beat, steps, does }) {
    if (beat % 2 === 1 || !does(0.35)) return
    const pitch = noteOf(steps[beat / 2] + 15)
    playSound({
      from: pitch,
      to: pitch,
      seconds: 1.2,
      wave: "sine",
      volume: 0.025,
    })
  },
}

/** Plays on, one step of the game after another. */
export const createMusic = () => {
  const melody: Melody = { at: 7 }
  let random = seedRandom(3)
  const below = (end: number) => {
    const drawn = randomBelow(random, end)
    random = drawn.random
    return drawn.value
  }
  return (painted: readonly PartId[], steps: number) => {
    if (steps % BEAT !== 0) return
    const count = steps / BEAT
    const bar = Math.floor(count / BEATS_PER_BAR)
    const chord = CHORDS[Math.floor(bar / BARS_PER_CHORD) % CHORDS.length]
    const beat = {
      ...chord,
      beat: count % BEATS_PER_BAR,
      bar,
      below,
      melody,
      does: (chance: number) => below(100) < chance * 100,
    }
    for (const id of painted) VOICES[id](beat)
  }
}
