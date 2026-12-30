/*
 * The score, from Grieg's own version of it for piano (op. 46 no. 4, The
 * University Society, 1918), in the pitches and with the accents he wrote. The
 * plucked offbeats, the horns and the drums are arranged from its harmony.
 */

export const BEATS_PER_BAR = 4
export const BARS = 88

/** One or more pitches that sound together. Pitches are counted as in MIDI. */
export type Tone = Readonly<{
  /** When it begins, in beats from the beginning of the piece. */
  at: number
  beats: number
  pitches: readonly number[]
  isAccented: boolean
}>

const NOTES = ["c", "c#", "d", "d#", "e", "f", "f#", "g", "g#", "a", "a#", "b"]

const pitchOf = (name: string) =>
  NOTES.indexOf(name.slice(0, -1)) + 12 * (Number(name.at(-1)) + 1)

/**
 * Reads `f#4/a4:2>`: these two pitches, for two halves of a beat, accented. It is
 * one half if it doesn't say. `-` is a rest.
 */
export const readBar = (bar: string, from: number, octaves = 0): Tone[] => {
  const tones: Tone[] = []
  let at = from
  for (const word of bar.split(" ")) {
    const [names, halves = "1"] = word.replace(">", "").split(":")
    const beats = Number(halves) / 2
    if (names !== "-") {
      tones.push({
        at,
        beats,
        pitches: names.split("/").map((name) => pitchOf(name) + 12 * octaves),
        isAccented: word.endsWith(">"),
      })
    }
    at += beats
  }
  return tones
}

type Phrase = readonly string[]

/** A phrase from a bar on, as many octaves higher as it says. */
const phrase = (bar: number, bars: Phrase, octaves = 0): Tone[] =>
  bars.flatMap((each, i) =>
    readBar(each, (bar - 1 + i) * BEATS_PER_BAR, octaves),
  )

const HOME: Phrase = [
  "b1 c#2 d2 e2 f#2> d2 f#2:2",
  "f2> c#2 f2:2 e2> c2 e2:2",
  "b1 c#2 d2 e2 f#2> d2 f#2 b2",
  "a2 f#2 d2 f#2 a2:4>",
]
/** Later on, the third bar runs up without an accent. */
const HOME_LIGHT: Phrase = [
  ...HOME.slice(0, 2),
  "b1 c#2 d2 e2 f#2 d2 f#2 b2",
  HOME[3],
]
const HOME_CHARGE: Phrase = [
  HOME[0].replace("b1", "b1>"),
  ...HOME_LIGHT.slice(1),
]
const HOME_CLOSING: Phrase = [...HOME_LIGHT.slice(0, 3), "f#2 d2 f#2 b2 b1:4>"]
const AWAY: Phrase = [
  "f#2 g#2 a#2 b2 c#3> a#2 c#3:2",
  "d3> a#2 d3:2 c#3> a#2 c#3:2",
  "f#2 g#2 a#2 b2 c#3> a#2 c#3:2",
  "d3> a#2 d3:2 c#3:4>",
]
/** In the chase, every longer note is hit hard. */
const AWAY_HARD: Phrase = AWAY.map((bar) => bar.replaceAll(":2", ":2>"))
const AWAY_BRIGHT: Phrase = AWAY_HARD.map((bar) => bar.replaceAll("d3", "d#3"))
const RUN: Phrase = ["b4 c#5 d5 e5 f#5 d5 f#5 b5", "a#5 f#5 a#5 c#6 b5:4>"]
const CRASH = "-:2 d6/b6:2> -:4"

/** Everything that the player's actions play. */
export const MELODY: readonly Tone[] = [
  ...phrase(2, HOME),
  ...phrase(6, HOME, 1),
  ...phrase(10, AWAY),
  ...phrase(14, AWAY, 1),
  ...phrase(18, HOME),
  ...phrase(22, HOME, 1),
  ...phrase(26, HOME_LIGHT, 2),
  ...phrase(30, HOME_LIGHT, 3),
  ...phrase(34, AWAY, 2),
  ...phrase(38, AWAY, 3),
  ...phrase(42, HOME_LIGHT, 2),
  ...phrase(46, HOME_CLOSING, 3),
  ...phrase(50, HOME_CHARGE, 4),
  ...phrase(54, HOME_CHARGE, 4),
  ...phrase(58, AWAY_HARD, 4),
  ...phrase(62, AWAY_BRIGHT, 4),
  ...phrase(66, HOME_LIGHT, 4),
  ...phrase(70, HOME_CLOSING, 4),
  ...phrase(74, [CRASH, CRASH]),
  ...phrase(76, RUN),
  ...phrase(78, [CRASH, CRASH]),
  ...phrase(80, RUN, 1),
  ...phrase(82, [CRASH, CRASH]),
  ...phrase(84, ["-:2 d6/b6:2 d6/b6:2 d6/b6:2"]),
  ...phrase(85, ["d6/b6:2 d6/b6:2 d6/b6:2 d6/b6:2"]),
  ...phrase(88, [CRASH]),
]

const HOME_STEPS: Phrase = [
  "b0:2 f#1:2 b0:2 f#1:2",
  "b0:2 f#1:2 b0:2 f#1:2",
  "b0:2 f#1:2 b0:2 f#1:2",
  "d1:2 a1:2 d1:2 a1:2",
]
const AWAY_STEPS: Phrase = [
  "f#1:2 c#2:2 f#1:2 c#2:2",
  "d1:2 a#1:2 f#1:2 c#2:2",
  "f#1:2 c#2:2 f#1:2 c#2:2",
  "d1:2 a#1:2 f#1:2 c#2:2",
]
const HOME_CHASE: Phrase = [
  "b1> a2 g2 f#2 b1> a2 g2 f#2",
  "b1> a2 g2 f#2 b1> a2 g2 f#2",
  "b1> a2 g2 f#2 b1> a2 g2 f#2",
  "d2> c#3 b2 a2 d2> c#3 b2 a2",
]
const HOME_CHASE_CLOSING: Phrase = [...HOME_CHASE.slice(0, 3), HOME_CHASE[0]]
const HOME_CHASE_LAST: Phrase = [
  ...HOME_CHASE.slice(0, 3),
  "d2> c#3 a2 g2 d2> c#3 a2 g2",
]
const AWAY_CHASE: Phrase = [
  "f#2> e3 d3 c#3 f#2> e3 d3 c#3",
  "d2> c#3 d3 e3 f#2> e3 d3 c#3",
  "f#2> e3 d3 c#3 f#2> e3 d3 c#3",
  "d2> c#3 d3 e3 f#2> e3 d3 c#3",
]
const AWAY_BRIGHT_CHASE: Phrase = [
  "f#2> f3 d#3 c#3 f#2> f3 d#3 c#3",
  "d#2> c#3 d#3 f3 f#2> f3 d#3 c#3",
  "f#2> f3 d#3 c#3 f#2> f3 d#3 c#3",
  "d#2> c#3 d#3 f3 f#2> f3 d#3 c#3",
]
const CRASH_STEPS = "b1:2> b1:2 -:4"
const RUN_STEPS: Phrase = ["g2:2> g2:2 f#2:2> f#2:2", "f#1:2> f#2:2 b1:2> b1:2"]

/** The bass: what the player's feet play. */
export const FOOTSTEPS: readonly Tone[] = [
  ...phrase(2, HOME_STEPS),
  ...phrase(6, HOME_STEPS),
  ...phrase(10, AWAY_STEPS),
  ...phrase(14, AWAY_STEPS),
  ...phrase(18, HOME_STEPS),
  ...phrase(22, [
    ...HOME_STEPS.slice(0, 2),
    "b0:2 b1:2 a1:2 g1:2",
    "f#1:2 e1:2 c#1:2 b0:2",
  ]),
  ...phrase(26, HOME_STEPS, 1),
  ...phrase(30, HOME_STEPS, 1),
  ...phrase(34, AWAY_STEPS, 1),
  ...phrase(38, AWAY_STEPS, 1),
  ...phrase(42, HOME_STEPS, 1),
  ...phrase(
    46,
    [
      ...HOME_STEPS.slice(0, 2),
      "b0:2 b1:2 a1:2 g1:2",
      "f#1:2 e1:2> d1:2> c#1:2>",
    ],
    1,
  ),
  ...phrase(50, HOME_CHASE),
  ...phrase(54, HOME_CHASE_CLOSING),
  ...phrase(58, AWAY_CHASE),
  ...phrase(62, AWAY_BRIGHT_CHASE),
  ...phrase(66, HOME_CHASE_LAST),
  ...phrase(70, HOME_CHASE_CLOSING),
  ...phrase(74, [CRASH_STEPS, CRASH_STEPS, ...RUN_STEPS]),
  ...phrase(78, [CRASH_STEPS, CRASH_STEPS, ...RUN_STEPS]),
  ...phrase(82, [CRASH_STEPS, CRASH_STEPS]),
  ...phrase(84, ["b1:2> b1:2 b1:2 b1:2", "b1:2 b1:2 b1:2 b1:2"]),
  ...phrase(88, ["b0:2> -:6"]),
]

const barStart = (bar: number) => (bar - 1) * BEATS_PER_BAR

/** Who joins the player, and from which beat on. The bassoon plays along. */
export const PARTS = [
  { name: "bassoon", joins: barStart(10) },
  { name: "plucks", joins: barStart(18) },
  { name: "bows", joins: barStart(26) },
  { name: "drums", joins: barStart(34) },
  { name: "horns", joins: barStart(42) },
  { name: "cymbal", joins: barStart(50) },
] as const

export type Part = (typeof PARTS)[number]["name"]

type Written = Tone & Readonly<{ part: Part | "call" }>

const HOME_PLUCKS: Phrase = [
  "-:2 d3/f#3:2 -:2 d3/f#3:2",
  "-:2 c#3/f3:2 -:2 c3/e3:2",
  "-:2 d3/f#3:2 -:2 d3/f#3:2",
  "-:2 d3/f#3:2 -:2 d3/f#3:2",
]
const AWAY_PLUCKS: Phrase = [
  "-:2 f#3/a#3:2 -:2 f#3/a#3:2",
  "-:2 f#3/a#3:2 -:2 f#3/a#3:2",
  "-:2 f#3/a#3:2 -:2 f#3/a#3:2",
  "-:2 f#3/a#3:2 -:2 f#3/a#3:2",
]
const HOME_BOWS: Phrase = [
  "-:2 f#2/d3:.5 f2:.5 f#2 -:2 f#2/d3:.5 f2:.5 f#2",
  "-:2 f#2/c#3:.5 f2:.5 f#2 -:2 f#2/c3:.5 f2:.5 f#2",
  "-:2 f#2/d3:.5 f2:.5 f#2 -:2 f#2/d3:.5 f2:.5 f#2",
  "-:2 a2/f#3:.5 g#2:.5 a2 -:2 a2/f#3:.5 g#2:.5 a2",
]
const AWAY_BOWS: Phrase = [
  "-:2 c#3/a#3:.5 c3:.5 c#3 -:2 c#3/a#3:.5 c3:.5 c#3",
  "-:2 d3/a#3:.5 c#3:.5 d3 -:2 c#3/a#3:.5 c3:.5 c#3",
  "-:2 c#3/a#3:.5 c3:.5 c#3 -:2 c#3/a#3:.5 c3:.5 c#3",
  "-:2 d3/a#3:.5 c#3:.5 d3 -:2 c#3/a#3:.5 c3:.5 c#3",
]
/** Three in a beat: `low` on the first beat, and `high` on the second. */
const whirl = (low: string, high: string, under: string, on: string) =>
  [low, under, on, high, under, on].map((name) => `${name}:${2 / 3}`).join(" ")
const HOME_WHIRL: Phrase = [
  `${whirl("b1", "d3", "f2", "f#2")} ${whirl("b1", "d3", "f2", "f#2")}`,
  `${whirl("b1", "c#3", "f2", "f#2")} ${whirl("b1", "c3", "f2", "f#2")}`,
  `${whirl("b1", "d3", "f2", "f#2")} ${whirl("b1", "d3", "f2", "f#2")}`,
  `${whirl("d2", "f#3", "g#2", "a2")} ${whirl("d2", "f#3", "g#2", "a2")}`,
]
const HOME_STORM: Phrase = [
  "f#4/b4:4 f#4/b4:4",
  "f4/b4:4 e4/b4:4",
  "f#4/b4:4 f#4/b4:4",
  "d4/a4:4 d4/a4:4",
]
const AWAY_STORM: Phrase = [
  "f#4/a#4:4 f#4/a#4:4",
  "d4/a#4:4 c#4/a#4:4",
  "f#4/a#4:4 f#4/a#4:4",
  "d4/a#4:4 c#4/a#4:4",
]
const AWAY_BRIGHT_STORM = AWAY_STORM.map((bar) => bar.replace("d4", "d#4"))
const CRASH_CHORD = "-:2 d3/f3/g#3/b3:2> -:4"
const RUN_CHORDS: Phrase = [
  "-:2 d3/g3/b3:2 -:2 d3/f#3/b3:2",
  "-:2 c#3/f#3/a#3:2 -:2 d3/f#3/b3:2",
]
const CRASHES: Phrase = [CRASH_CHORD, CRASH_CHORD]

const HOME_HORNS: Phrase = [
  "b2/f#3:4 b2/f#3:4",
  "b2/c#3:4 b2/c3:4",
  "b2/f#3:4 b2/f#3:4",
  "d3/a3:4 d3/a3:4",
]
const HOME_BLASTS: Phrase = [
  "b2/d3/f#3:3> - b2/d3/f#3:3> -",
  "b2/c#3/f3:3> - b2/c3/e3:3> -",
  "b2/d3/f#3:3> - b2/d3/f#3:3> -",
  "a2/d3/f#3:3> - a2/d3/f#3:3> -",
]
const AWAY_BLASTS: Phrase = [
  "a#2/c#3/f#3:3> - a#2/c#3/f#3:3> -",
  "a#2/d3/f#3:3> - a#2/c#3/f#3:3> -",
  "a#2/c#3/f#3:3> - a#2/c#3/f#3:3> -",
  "a#2/d3/f#3:3> - a#2/c#3/f#3:3> -",
]
const AWAY_BRIGHT_BLASTS = AWAY_BLASTS.map((bar) => bar.replace("d3", "d#3"))
const FLURRY: Phrase = [
  "-:2 d3/f3/g#3/b3:2 d3/f3/g#3/b3:2 d3/f3/g#3/b3:2",
  "d3/f3/g#3/b3:2 d3/f3/g#3/b3:2 d3/f3/g#3/b3:2 d3/f3/g#3/b3:2",
]
const LAST_CHORD = "-:2 b2/d3/f#3/b3:2> -:4"

const repeat = (times: number, bar: string): Phrase =>
  Array.from({ length: times }, () => bar)

const HOME_DRUM = "b2:2> -:2 b2:2 -:2"
const AWAY_DRUM = "f#2:2> -:2 f#2:2 -:2"
const DRUM_RUN: Phrase = ["b2:2> -:2 f#2:2> -:2", "f#2:2> -:2 b2:2> -:2"]
const ROLL = Array.from({ length: 24 }, () => "b2:.25")

const PLAYED: Readonly<
  Record<Exclude<Part, "bassoon"> | "call", readonly Tone[]>
> = {
  call: phrase(1, ["f#3/f#4:8>"]),
  plucks: [
    ...phrase(18, HOME_PLUCKS),
    ...phrase(22, HOME_PLUCKS),
    ...phrase(26, HOME_PLUCKS, 1),
    ...phrase(30, HOME_PLUCKS, 1),
    ...phrase(34, AWAY_PLUCKS, 1),
    ...phrase(38, AWAY_PLUCKS, 1),
    ...phrase(42, HOME_PLUCKS, 1),
    ...phrase(46, HOME_PLUCKS.slice(0, 3), 1),
  ],
  bows: [
    ...phrase(26, HOME_BOWS),
    ...phrase(30, HOME_BOWS),
    ...phrase(34, AWAY_BOWS),
    ...phrase(38, AWAY_BOWS),
    ...phrase(42, HOME_WHIRL),
    ...phrase(46, HOME_WHIRL.slice(0, 2)),
    ...phrase(48, ["b1:2 b2/b3:2 a2/a3:2 g2/g3:2"]),
    ...phrase(49, ["f#2/f#3:2 e2/e3:2> d2/d3:2> c#2/c#3:2>"]),
    ...phrase(50, HOME_STORM),
    ...phrase(54, HOME_STORM),
    ...phrase(58, AWAY_STORM),
    ...phrase(62, AWAY_BRIGHT_STORM),
    ...phrase(66, HOME_STORM),
    ...phrase(70, [...HOME_STORM.slice(0, 3), HOME_STORM[0]]),
    ...phrase(74, [...CRASHES, ...RUN_CHORDS], 1),
    ...phrase(78, [...CRASHES, ...RUN_CHORDS], 1),
    ...phrase(82, [...CRASHES, ...FLURRY], 1),
    ...phrase(88, [LAST_CHORD], 1),
  ],
  drums: [
    ...phrase(34, repeat(8, AWAY_DRUM)),
    ...phrase(42, repeat(6, HOME_DRUM)),
    ...phrase(48, [HOME_DRUM, "-:2 b2:2> b2:2> b2:2>"]),
    ...phrase(50, repeat(8, HOME_DRUM)),
    ...phrase(58, repeat(8, AWAY_DRUM)),
    ...phrase(66, repeat(8, HOME_DRUM)),
    ...phrase(74, [CRASH_STEPS, CRASH_STEPS, ...DRUM_RUN]),
    ...phrase(78, [CRASH_STEPS, CRASH_STEPS, ...DRUM_RUN]),
    ...phrase(82, [CRASH_STEPS, CRASH_STEPS]),
    ...phrase(86, [["-:4", ...ROLL, ...ROLL].join(" ")]),
    ...phrase(88, ["b2:2> b2:2> -:4"]),
  ],
  horns: [
    ...phrase(42, HOME_HORNS),
    ...phrase(46, HOME_HORNS.slice(0, 2)),
    ...phrase(48, ["b2/f#3:2 b2/b3:2 a2/a3:2 g2/g3:2"]),
    ...phrase(49, ["f#2/f#3:2 e2/e3:2> d2/d3:2> c#2/c#3:2>"]),
    ...phrase(50, HOME_BLASTS),
    ...phrase(54, HOME_BLASTS),
    ...phrase(58, AWAY_BLASTS),
    ...phrase(62, AWAY_BRIGHT_BLASTS),
    ...phrase(66, HOME_BLASTS),
    ...phrase(70, [...HOME_BLASTS.slice(0, 3), HOME_BLASTS[0]]),
    ...phrase(74, [...CRASHES, ...RUN_CHORDS]),
    ...phrase(78, [...CRASHES, ...RUN_CHORDS]),
    ...phrase(82, [...CRASHES, ...FLURRY]),
    ...phrase(88, [LAST_CHORD]),
  ],
  cymbal: [
    ...phrase(50, repeat(24, "b1:2> b1:2 b1:2> b1:2")),
    ...phrase(76, repeat(2, "b1:2 b1:2 b1:2 b1:2")),
    ...phrase(80, repeat(2, "b1:2 b1:2 b1:2 b1:2")),
    ...phrase(86, ["-:4 b1:12"]),
    ...phrase(88, ["b1:2> b1:2> -:4"]),
  ],
}

/**
 * What plays along with the player, in the order in which it sounds. The call is
 * the mountain's, so it never drops out.
 */
export const ORCHESTRA: readonly Written[] = Object.entries(PLAYED)
  .flatMap(([part, tones]) =>
    tones.map((tone): Written => ({ ...tone, part: part as Written["part"] })),
  )
  .sort((a, b) => a.at - b.at)

const chord = (names: string) => names.split(" ").map((name) => pitchOf(name))
const B_MINOR = chord("b2 d3 f#3")
const F_SHARP = chord("a#2 c#3 f#3")
const HOME_HARMONY = [
  B_MINOR,
  B_MINOR,
  chord("b2 c#3 f3"),
  chord("c3 e3 g3"),
  B_MINOR,
  B_MINOR,
  chord("a2 d3 f#3"),
  chord("a2 d3 f#3"),
]
const AWAY_HARMONY = [
  F_SHARP,
  F_SHARP,
  chord("a#2 d3 f#3"),
  F_SHARP,
  F_SHARP,
  F_SHARP,
  chord("a#2 d3 f#3"),
  F_SHARP,
]
const AWAY_BRIGHT_HARMONY = AWAY_HARMONY.map((pitches, i) =>
  i % 4 === 2 ? chord("a#2 d#3 f#3") : pitches,
)
const CRASH_HARMONY = chord("b2 d3 f3 g#3")
const CODA_HARMONY = [
  CRASH_HARMONY,
  CRASH_HARMONY,
  CRASH_HARMONY,
  CRASH_HARMONY,
  chord("b2 d3 g3"),
  B_MINOR,
  F_SHARP,
  B_MINOR,
]
/** For each half bar. */
const HARMONY = [
  F_SHARP,
  F_SHARP,
  ...HOME_HARMONY,
  ...HOME_HARMONY,
  ...AWAY_HARMONY,
  ...AWAY_HARMONY,
  ...HOME_HARMONY,
  ...HOME_HARMONY,
  ...HOME_HARMONY,
  ...HOME_HARMONY,
  ...AWAY_HARMONY,
  ...AWAY_HARMONY,
  ...HOME_HARMONY,
  ...HOME_HARMONY,
  ...HOME_HARMONY,
  ...HOME_HARMONY,
  ...AWAY_HARMONY,
  ...AWAY_BRIGHT_HARMONY,
  ...HOME_HARMONY,
  ...HOME_HARMONY,
  ...CODA_HARMONY,
  ...CODA_HARMONY,
  ...Array.from({ length: 8 }, () => CRASH_HARMONY),
]

/** Pitches from the middle of the orchestra that fit in at a beat. */
export const harmonyAt = (beat: number): readonly number[] =>
  HARMONY[Math.max(0, Math.floor(beat / 2))] ?? B_MINOR

/** How loud it is, from 0 to 1: as Grieg marked it, growing in between. */
const LOUDNESS = [
  { bar: 1, is: 0.42 },
  { bar: 26, is: 0.47 },
  { bar: 34, is: 0.52 },
  { bar: 42, is: 0.65 },
  { bar: 49.99, is: 0.8 },
  { bar: 50, is: 0.9 },
  { bar: 74, is: 1 },
  { bar: 83.99, is: 1 },
  { bar: 84, is: 0.4 },
  { bar: 86, is: 0.8 },
  { bar: 88, is: 1 },
] as const

export const loudnessAt = (beat: number): number => {
  const bar = beat / BEATS_PER_BAR + 1
  const i = LOUDNESS.findLastIndex((each) => each.bar <= bar)
  const from = LOUDNESS[Math.max(0, i)]
  const to = LOUDNESS[i + 1] ?? from
  if (to === from) return from.is
  return from.is + ((to.is - from.is) * (bar - from.bar)) / (to.bar - from.bar)
}
