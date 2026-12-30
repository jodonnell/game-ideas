import type { Instruments } from "./instruments"
import { BAR_BEATS, stageAt } from "./sim/stages"

/** The beat is written in sixteenths. */
export const PER_BEAT = 4
const PER_BAR = BAR_BEATS * PER_BEAT
export const perStage = (stage: number) => stageAt(stage).bars * PER_BAR

const MINOR = [0, 2, 3, 5, 7, 8, 10]
/** A step of the scale, in semitones. The scale goes on above and below. */
const inScale = (degree: number) =>
  MINOR[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7)

/** The step of the scale that each bar of a stage is built on. */
const ROOTS = [0, 0, 5, 2, 6, 4]
/** Each crack lifts the music to another key, and each run begins in another. */
const KEYS = [0, 3, 5, -4, -2, 1]
const keyOf = ({ stage, run }: Pick<Moment, "stage" | "run">) =>
  KEYS[(stage + run) % KEYS.length]

/**
 * The tune of a bar, as a sixteenth and a step above the root for each note. A run
 * has one of them.
 */
const TUNES: readonly (readonly (readonly [number, number])[])[] = [
  [
    [0, 0],
    [3, 2],
    [6, 4],
    [8, 3],
    [10, 2],
    [14, 0],
  ],
  [
    [0, 4],
    [3, 2],
    [6, 0],
    [10, 2],
    [12, 3],
    [14, 2],
  ],
  [
    [0, 0],
    [2, 0],
    [3, 4],
    [6, 2],
    [8, 4],
    [11, 3],
    [14, 1],
  ],
]
/** The tune in a mirror. With what it mirrors, it is always in harmony. */
const mirrored = (degree: number) => 4 - degree

/** Where each instrument is to be heard. */
export type Desk = Readonly<{
  drums: AudioNode
  /** It gives way to each kick. */
  pumped: AudioNode
  duck: (at: number) => void
  /** One for each self. It is heard from where that self is. */
  voices: readonly AudioNode[]
}>

type Moment = Readonly<{
  stage: number
  /** Which sixteenth of the stage it is. */
  sixteenth: number
  /** When, in seconds of the audio clock. */
  at: number
  /** How long a sixteenth is, in seconds. */
  length: number
  /** How many runs there were before this one. */
  run: number
}>

/** Plays all that begins in one sixteenth. Each stage adds to the one before. */
export const playMoment = (
  play: Instruments,
  desk: Desk,
  { stage, sixteenth, at, length, run }: Moment,
) => {
  const bar = Math.floor(sixteenth / PER_BAR)
  const inBar = sixteenth % PER_BAR
  const inBeat = sixteenth % PER_BEAT
  const root = ROOTS[bar]
  const key = keyOf({ stage, run })
  const note = (degree: number) => key + inScale(root + degree)
  /** After a crack there is only the tune, before all of it comes back at once. */
  const isBreak = stage > 0 && bar === 0
  const left = perStage(stage) - sixteenth

  if (left === PER_BAR) play.riser(desk.drums, at, left * length, 0.16)

  if (inBeat === 0 && !isBreak && left > 8) {
    play.kick(desk.drums, at, 0.62)
    desk.duck(at)
  }
  if (isBreak && inBar === 0) {
    play.kick(desk.drums, at, 0.7)
    play.boom(desk.drums, at, 0.4)
  }
  // The glass has folded over.
  if (isBreak && inBar === PER_BEAT) {
    play.kick(desk.drums, at, 0.7)
    play.clap(desk.drums, at, 0.4)
  }
  if (!isBreak) {
    if (inBeat === 2) play.hat(desk.drums, at, 0.3)
    if (stage > 0 && inBeat % 2 === 1) play.hat(desk.drums, at, 0.13, 0.02)
    if (stage > 1 && inBeat === 2) play.hat(desk.drums, at, 0.16, 0.14)
    if (stage > 0 && inBar % 8 === 4) play.clap(desk.drums, at, 0.42)
    if (left <= 8 && (left <= 4 || inBeat % 2 === 0)) {
      play.clap(desk.drums, at, 0.4 - left * 0.035)
    }
    // From the sixth stage on, the drum stumbles forward.
    if (stage > 4 && (inBar === 7 || inBar === 11 || inBar === 14)) {
      play.kick(desk.drums, at, 0.4)
    }
    const isBass = stage === 0 ? inBeat === 2 : inBeat !== 0
    if (isBass && left > 4) {
      const jump = stage > 0 && inBeat === 3 ? 12 : 0
      play.bass(desk.pumped, at, note(0) - 24 + jump, length * 1.4, 0.24)
    }
  }

  const tune = TUNES[run % TUNES.length]
  const sung = tune.find(([when]) => when === inBar)
  if (sung && (stage > 0 || bar > 0 || run > 0)) {
    const [, degree] = sung
    play.glass(desk.voices[0], at, note(degree) + 12, 0.22)
    if (stage > 0) {
      play.glass(desk.voices[1], at, note(mirrored(degree)) + 12, 0.2)
    }
    if (stage > 1) {
      play.pluck(desk.voices[2], at, note(mirrored(degree) + 7), 0.13)
    }
    if (stage > 3) play.pluck(desk.voices[0], at, note(degree), 0.16)
  }
  if (stage > 1 && !isBreak) {
    const steps = [0, 2, 4, 7, 9, 7, 4, 2]
    play.pluck(desk.pumped, at, note(steps[sixteenth % 8]) + 12, 0.07)
  }
  if (inBar === 0 && (stage > 2 || isBreak)) {
    const chord = [0, 2, 4, 7].map(note)
    play.pad(desk.pumped, at, chord, PER_BAR * length, 0.05)
  }
}

/** Each near miss of a run is a step higher than the last, over two octaves. */
export const playGraze = (
  play: Instruments,
  to: AudioNode,
  { stage, sixteenth, at, run }: Moment,
  before: number,
) => {
  const root = ROOTS[Math.floor(sixteenth / PER_BAR)]
  const chord = [0, 2, 4, 7, 9, 11, 14]
  const degree = root + chord[Math.min(before, chord.length - 1)]
  play.ting(to, at, keyOf({ stage, run }) + inScale(degree) + 24, 0.07)
}

/** The sound of a row that arrives: the more stones it has, the fuller. */
export const playArrival = (
  play: Instruments,
  to: AudioNode,
  { stage, sixteenth, at, run }: Moment,
  stones: number,
) => {
  const root = ROOTS[Math.floor(sixteenth / PER_BAR)]
  const key = keyOf({ stage, run })
  const up = (Math.floor(sixteenth / PER_BEAT) % BAR_BEATS) * 2
  const volume = 0.07 + stones * 0.008
  for (const degree of [0, 4]) {
    play.glass(to, at, key + inScale(root + degree + up), volume, 0.3)
  }
  play.hat(to, at, volume, 0.08)
}
