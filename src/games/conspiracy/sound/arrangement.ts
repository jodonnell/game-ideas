import { STEPS_PER_SECOND } from "@/src/sim/pace"
import type { Note } from "../sim/rules"
import { BEATS_PER_BAR, PARTS } from "../sim/score"
import { beatAt } from "../sim/tempo"

type Pitched =
  | "pluck"
  | "bow"
  | "shiver"
  | "bassoon"
  | "horn"
  | "call"
  | "piccolo"
  | "pan"
  | "timpani"
  | "squeeze"
  | "spring"
  | "tine"
  | "bird"
type Unpitched =
  | "boom"
  | "cymbal"
  | "swell"
  | "footfall"
  | "gulp"
  | "spit"
  | "crockery"
  | "flutter"
export type Instrument = Pitched | Unpitched

type Ways = Readonly<{
  volume: number
  /** In seconds. Without it, it rings for as long as it likes. */
  length?: number
  /** By how much it ends lower than it began, in half tones. */
  fall?: number
  /** How much later than the note it begins, in seconds. */
  late?: number
}>

/** One instrument's share of a note. */
export type Sound = Ways &
  Readonly<{ instrument: Instrument; pitch: number | null }>

const on = (instrument: Pitched, pitch: number, ways: Ways): Sound => ({
  instrument,
  pitch,
  ...ways,
})
const noise = (instrument: Unpitched, ways: Ways): Sound => ({
  instrument,
  pitch: null,
  ...ways,
})

/** From how loud on more instruments join in what the player plays. */
const FULL = 0.42
const WILD = 0.65

/** Low strings are hard to hear, unless there are others an octave above. */
const LOW = 42

/** The bassoon can't go up as high as the melody: it plays that octaves lower. */
const HIGHEST_BASSOON = 58
const forBassoon = (pitch: number) =>
  pitch - 12 * Math.max(0, Math.ceil((pitch - HIGHEST_BASSOON) / 12))

/** A bird has the tune, but so many octaves higher. */
const BIRD_ABOVE = 5

/** In the loud part, where the cymbal plays, only the accents are above this. */
const isAccented = (force: number) => force > 0.85

const barOf = (step: number) => beatAt(step) / BEATS_PER_BAR + 1

/**
 * How far each bar is turned up. What is soft would hardly be heard on a small
 * speaker, and the chase needs room above it to grow in until the end. It goes up
 * by a step wherever somebody joins, so that one hears it grow from the first.
 */
const LEVELS = [
  { bar: 1, is: 1.28 },
  { bar: 9.99, is: 1.28 },
  { bar: 10, is: 1.42 },
  { bar: 17.99, is: 1.42 },
  { bar: 18, is: 1.5 },
  { bar: 25.99, is: 1.5 },
  { bar: 26, is: 1.58 },
  { bar: 33.99, is: 1.3 },
  { bar: 34, is: 1.34 },
  { bar: 41.99, is: 1 },
  { bar: 42, is: 0.94 },
  { bar: 49.99, is: 0.58 },
  { bar: 50, is: 0.6 },
  { bar: 66, is: 0.72 },
  { bar: 74, is: 0.92 },
  { bar: 84, is: 1 },
  { bar: 88, is: 1 },
] as const

/**
 * How much more the player is turned up than all the rest. The tune is theirs, and
 * the more there are who play along, the more it takes to be heard above them.
 */
const LEAD = [
  { bar: 1, is: 1.05 },
  { bar: 26, is: 1.15 },
  { bar: 42, is: 1.35 },
  { bar: 50, is: 1.8 },
  { bar: 74, is: 1.6 },
] as const
/** And how much the others are held back for it, in the chase */
const HELD_BACK = 0.86

/** Who has just joined is louder for so many bars, so that one hears who it is. */
const NEW_FOR = 2
const NEW = 1.55

type Level = Readonly<{ bar: number; is: number }>
const levelOn = (levels: readonly Level[], bar: number): number => {
  const i = Math.max(
    0,
    levels.findLastIndex((each) => each.bar <= bar),
  )
  const from = levels[i]
  const to = levels[i + 1] ?? from
  if (to === from) return from.is
  return from.is + ((to.is - from.is) * (bar - from.bar)) / (to.bar - from.bar)
}

/** What the player does is heard at once, whoever plays it. */
export const isOwn = (voice: Note["voice"]) =>
  voice === "jump" || voice === "slide" || voice === "strike"

export const levelOf = ({ at, voice, isWritten }: Note): number => {
  const bar = barOf(at)
  const isHeldBack = bar >= 50 && isWritten
  const joins = PARTS.find(({ name }) => name === voice)?.joins
  const since = joins === undefined ? NEW_FOR : bar - 1 - joins / BEATS_PER_BAR
  const isNew = since < NEW_FOR && bar < 50
  const share = isOwn(voice)
    ? levelOn(LEAD, bar)
    : (isHeldBack ? HELD_BACK : 1) * (isNew ? NEW : 1)
  return levelOn(LEVELS, bar) * share
}

/** From the last return of the tune on, the brass plays it with the player. */
const BRASS_FROM = 66

const RIP_SECONDS = 0.018

/** After how much of its time a mouth spits out what it has taken in. */
export const SPAT_AT = 0.42

/** Which instruments play a note, and how. */
export const arrange = (note: Note): readonly Sound[] => {
  const { voice, pitches, force, isWritten } = note
  const seconds = note.steps / STEPS_PER_SECOND
  const low = pitches[0] ?? 0
  const top = pitches.at(-1) ?? 0
  const isFull = isWritten && force > FULL
  const isWild = isWritten && force > WILD
  // At its wildest, the melody is so high that most play it an octave lower.
  const main = isWild && top > 80 ? top - 12 : top
  const isLow = top < LOW
  const flute = isWild
    ? [on("piccolo", top, { volume: 0.2, length: 0.8 * seconds })]
    : []

  const brass =
    isWild && barOf(note.at) >= BRASS_FROM
      ? [on("call", main - 12, { volume: 0.5, length: 0.85 * seconds })]
      : []

  switch (voice) {
    case "step":
      return [
        on("pluck", low, { volume: 0.9 }),
        ...(low < LOW ? [on("pluck", low + 12, { volume: 0.55 })] : []),
        noise("footfall", { volume: 0.25 }),
      ]
    case "jump":
      return [
        on("pluck", main, { volume: 1 }),
        ...(isLow ? [on("pluck", top + 12, { volume: 0.6 })] : []),
        ...(isFull
          ? [on("bow", main, { volume: 0.6, length: 0.7 * seconds })]
          : []),
        ...flute,
        ...brass,
      ]
    case "slide":
      return [
        on("bow", main, { volume: 0.95, length: seconds }),
        ...(isLow
          ? [on("bow", top + 12, { volume: 0.5, length: seconds })]
          : []),
        // A bow needs a moment to begin, and a finger doesn't.
        on("pluck", main, { volume: isFull ? 0.5 : 0.3 }),
        ...flute,
        ...brass,
      ]
    case "strike": {
      // Grieg has a chord ripped from below: three quick notes lead up to it.
      const rip = pitches.length > 1 ? [3, 2, 1, 0] : [0]
      return [
        ...rip.flatMap((below, i) => [
          on("pan", main - below, { volume: 0.55, late: i * RIP_SECONDS }),
          on("pluck", main - below, { volume: 0.6, late: i * RIP_SECONDS }),
        ]),
        ...(isLow ? [on("pan", top + 12, { volume: 0.4 })] : []),
        ...(isFull
          ? [on("bow", main, { volume: 0.55, length: 0.7 * seconds })]
          : []),
        ...flute,
        ...brass,
      ]
    }
    case "clash":
      return [
        noise("cymbal", { volume: 0.85, length: isWild ? 1.1 : 0.35 }),
        ...(isWild ? [noise("boom", { volume: 1.1 })] : []),
      ]
    case "gulp":
      // Swallowed, and spat out again
      return [
        on("horn", low, { volume: 0.55, length: 0.25, fall: 5 }),
        noise("gulp", { volume: 0.9, late: 0.05 }),
        noise("spit", { volume: 0.9, late: SPAT_AT * seconds }),
      ]
    case "squash":
      return [
        noise("boom", { volume: 0.9 }),
        on("squeeze", low + 24, { volume: 0.6, length: seconds, fall: 9 }),
      ]
    case "bounce":
      return [
        noise("boom", { volume: 0.6 }),
        on("spring", low + 12, { volume: 0.75 }),
      ]
    case "twang":
      return [
        noise("boom", { volume: 0.4 }),
        on("tine", low + 24, { volume: 0.7 }),
      ]
    case "flutter":
      return [
        on("horn", low, { volume: 0.4, length: 0.25, fall: 5 }),
        noise("flutter", { volume: 0.8 }),
      ]
    case "crack":
      return [
        on("horn", low, { volume: 0.55, length: seconds, fall: 5 }),
        noise("boom", { volume: 0.5 }),
        noise("crockery", { volume: 0.8 }),
      ]
    case "bird":
      return pitches.map((pitch) =>
        on("bird", pitch + 12 * BIRD_ABOVE, { volume: 0.3 }),
      )
    case "call":
      return pitches.map((pitch) => on("call", pitch, { volume: 0.7 }))
    case "bassoon":
      return [
        on("bassoon", forBassoon(low), { volume: 0.5, length: 0.8 * seconds }),
      ]
    case "plucks":
      return pitches.map((pitch) => on("pluck", pitch, { volume: 0.5 }))
    case "bows":
      return pitches.map((pitch) =>
        on(seconds > 0.4 ? "shiver" : "bow", pitch, {
          volume: 0.46,
          length: 0.85 * seconds,
        }),
      )
    case "horns":
      return pitches.map((pitch) =>
        on("horn", pitch, { volume: 0.44, length: 0.85 * seconds }),
      )
    case "drums":
      return [on("timpani", low, { volume: seconds < 0.1 ? 1 : 1.15 })]
    case "cymbal":
      if (seconds > 1) return [noise("swell", { volume: 0.7, length: seconds })]
      return isAccented(force)
        ? [
            noise("cymbal", { volume: 0.42, length: 0.2 }),
            noise("boom", { volume: 0.8 }),
          ]
        : [noise("cymbal", { volume: 0.22, length: 0.05 })]
  }
}
