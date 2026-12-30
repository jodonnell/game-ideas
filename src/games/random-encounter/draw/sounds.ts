import { playSound } from "@/src/session/sound"

type Tone = readonly [
  from: number,
  to: number,
  seconds: number,
  volume: number,
  wave?: OscillatorType,
]

/** Each is a few tones at once: a deep one is felt, and a high one is heard. */
const sound =
  (...tones: readonly Tone[]) =>
  () => {
    for (const [from, to, seconds, volume, wave] of tones) {
      playSound({ from, to, seconds, volume, wave })
    }
  }

/** Many short tones of any pitch are nearly a noise: something breaks. */
const crunch = (count: number, seconds: number) => {
  for (let i = 0; i < count; i += 1) {
    const from = 180 * 14 ** Math.random()
    const length = seconds * (0.3 + Math.random())
    playSound({
      from,
      to: from * 0.4,
      seconds: length,
      volume: 0.03,
      wave: "sawtooth",
    })
  }
}

const thud = sound(
  [145, 48, 0.36, 0.42, "sine"],
  [320, 60, 0.14, 0.11, "square"],
  [2200, 300, 0.05, 0.06, "sawtooth"],
)
const boom = sound(
  [145, 36, 0.5, 0.5, "sine"],
  [420, 50, 0.26, 0.12, "sawtooth"],
  [1800, 120, 0.12, 0.06, "square"],
)
const thunder = sound(
  [190, 30, 1, 0.5, "sine"],
  [95, 40, 1.2, 0.22],
  [520, 40, 0.4, 0.1, "sawtooth"],
)

/** Which step, which pitch, and how long */
const TUNE = [
  [4, 554, 0.2],
  [17, 659, 0.09],
  [23, 494, 0.09],
  [29, 880, 0.35],
  [50, 659, 0.2],
  [63, 988, 0.1],
  [70, 831, 0.1],
  [77, 880, 1.1],
] as const
/** So much of it is heard before the next battle breaks in. */
const SHORT = 30

export const SOUNDS = {
  whoosh: sound([420, 160, 0.07, 0.05]),
  bigWhoosh: sound([260, 80, 0.16, 0.1]),
  light: sound(
    [240, 90, 0.08, 0.13, "square"],
    [1400, 500, 0.03, 0.07, "sawtooth"],
    [190, 65, 0.09, 0.17, "sine"],
  ),
  kick() {
    crunch(3, 0.05)
    sound(
      [170, 55, 0.16, 0.34, "sine"],
      [300, 90, 0.09, 0.12, "square"],
      [1700, 420, 0.04, 0.06, "sawtooth"],
    )()
  },
  heavy() {
    crunch(5, 0.09)
    thud()
  },
  /** Somebody flies into another. */
  crash() {
    crunch(9, 0.22)
    boom()
  },
  lastBlow() {
    crunch(12, 0.4)
    thunder()
  },
  block: sound(
    [900, 760, 0.14, 0.07, "square"],
    [1350, 1180, 0.2, 0.12],
    [180, 80, 0.09, 0.3, "sine"],
  ),
  /** A shield falls. */
  clang: sound([1240, 1180, 0.5, 0.09], [1890, 1840, 0.35, 0.06]),
  hurt: sound(
    [820, 390, 0.24, 0.1, "square"],
    [210, 60, 0.2, 0.14, "sawtooth"],
    [150, 50, 0.25, 0.3, "sine"],
  ),
  /** A blow that stops nobody. */
  shrug: sound([620, 410, 0.07, 0.14], [170, 90, 0.09, 0.25, "sine"]),
  grab: sound([180, 420, 0.12, 0.09, "square"]),
  letGo: sound([520, 110, 0.24, 0.12, "sawtooth"]),
  land: sound([140, 45, 0.12, 0.32, "sine"], [700, 200, 0.05, 0.06, "square"]),
  jump: sound([240, 480, 0.09, 0.07]),
  shoot: sound([1300, 420, 0.22, 0.12]),
  warn: {
    lunge: sound([180, 520, 0.3, 0.2, "sine"], [540, 1560, 0.3, 0.08]),
    // A blade is drawn: the hardest blow is not the one to miss.
    swing: sound([620, 780, 0.26, 0.09, "square"], [1860, 2340, 0.3, 0.07]),
    cast: sound([500, 1500, 0.6, 0.09, "sine"]),
  },
  intoBattle: sound(
    [180, 1500, 0.42, 0.1, "sawtooth"],
    [90, 750, 0.42, 0.07, "square"],
  ),
  begin: sound(
    [130, 55, 0.5, 0.45, "sine"],
    [660, 655, 0.4, 0.1],
    [440, 437, 0.4, 0.1],
  ),
  /** The hand in the menu goes on. */
  choose: sound([1050, 1050, 0.04, 0.05, "square"]),
  breakMenu() {
    crunch(6, 0.14)
    sound([260, 70, 0.2, 0.2, "sine"])()
  },
  startled: sound([880, 1760, 0.12, 0.12, "square"]),
  /** The winner's tune, note by note. After the last fight, it is played to its end. */
  fanfare(step: number, isWhole: boolean) {
    const note = TUNE.find(([at]) => at === step)
    if (!note || (!isWhole && step > SHORT)) return
    const [, pitch, seconds] = note
    playSound({ from: pitch, to: pitch, seconds, volume: 0.09, wave: "square" })
    const low = pitch / 2
    playSound({ from: low, to: low, seconds, volume: 0.12 })
  },
  beaten: sound(
    [220, 110, 1.2, 0.12],
    [262, 131, 1.2, 0.12],
    [311, 155, 1.2, 0.12],
  ),
} as const
