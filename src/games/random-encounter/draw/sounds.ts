import { playSound } from "@/src/session/sound"

/** Many short tones of any pitch are nearly a noise: something breaks. */
const crunch = (count: number, seconds: number, volume: number) => {
  for (let i = 0; i < count; i += 1) {
    const from = 180 * 14 ** Math.random()
    playSound({
      from,
      to: from * 0.4,
      seconds: seconds * (0.3 + Math.random()),
      wave: "sawtooth",
      volume,
    })
  }
}

/** Each is a few made-up tones at once: a deep one is felt, a high one is heard. */
export const SOUNDS = {
  whoosh: () => playSound({ from: 420, to: 160, seconds: 0.07, volume: 0.05 }),
  bigWhoosh: () => playSound({ from: 260, to: 80, seconds: 0.16, volume: 0.1 }),
  light() {
    playSound({
      from: 240,
      to: 90,
      seconds: 0.08,
      wave: "square",
      volume: 0.13,
    })
    playSound({
      from: 1400,
      to: 500,
      seconds: 0.03,
      wave: "sawtooth",
      volume: 0.07,
    })
  },
  heavy() {
    crunch(5, 0.09, 0.05)
    playSound({ from: 170, to: 34, seconds: 0.3, wave: "sine", volume: 0.6 })
    playSound({
      from: 320,
      to: 50,
      seconds: 0.16,
      wave: "square",
      volume: 0.18,
    })
    playSound({
      from: 2200,
      to: 300,
      seconds: 0.05,
      wave: "sawtooth",
      volume: 0.1,
    })
  },
  crash() {
    crunch(9, 0.22, 0.06)
    playSound({ from: 130, to: 26, seconds: 0.5, wave: "sine", volume: 0.8 })
    playSound({
      from: 420,
      to: 40,
      seconds: 0.26,
      wave: "sawtooth",
      volume: 0.2,
    })
    playSound({
      from: 1800,
      to: 120,
      seconds: 0.12,
      wave: "square",
      volume: 0.12,
    })
  },
  block() {
    playSound({
      from: 900,
      to: 760,
      seconds: 0.14,
      wave: "square",
      volume: 0.07,
    })
    playSound({ from: 1350, to: 1180, seconds: 0.2, volume: 0.12 })
    playSound({ from: 140, to: 70, seconds: 0.09, wave: "sine", volume: 0.35 })
  },
  clang() {
    playSound({ from: 1240, to: 1180, seconds: 0.5, volume: 0.1 })
    playSound({ from: 1890, to: 1840, seconds: 0.35, volume: 0.07 })
  },
  lastBlow() {
    crunch(14, 0.4, 0.07)
    playSound({ from: 110, to: 20, seconds: 0.9, wave: "sine", volume: 0.9 })
    playSound({ from: 60, to: 28, seconds: 1.1, wave: "triangle", volume: 0.5 })
  },
  hurt() {
    playSound({
      from: 210,
      to: 60,
      seconds: 0.2,
      wave: "sawtooth",
      volume: 0.2,
    })
    playSound({ from: 110, to: 40, seconds: 0.25, wave: "sine", volume: 0.5 })
  },
  grab: () =>
    playSound({
      from: 180,
      to: 420,
      seconds: 0.12,
      wave: "square",
      volume: 0.09,
    }),
  letGo: () =>
    playSound({
      from: 520,
      to: 110,
      seconds: 0.24,
      wave: "sawtooth",
      volume: 0.12,
    }),
  land: () =>
    playSound({ from: 100, to: 40, seconds: 0.12, wave: "sine", volume: 0.35 }),
  jump: () => playSound({ from: 240, to: 480, seconds: 0.09, volume: 0.07 }),
  shoot() {
    playSound({ from: 1300, to: 420, seconds: 0.22, volume: 0.12 })
  },
  warn: {
    lunge: () =>
      playSound({
        from: 180,
        to: 520,
        seconds: 0.3,
        wave: "sine",
        volume: 0.2,
      }),
    swing: () =>
      playSound({
        from: 620,
        to: 780,
        seconds: 0.22,
        wave: "square",
        volume: 0.05,
      }),
    cast: () =>
      playSound({
        from: 500,
        to: 1500,
        seconds: 0.6,
        wave: "sine",
        volume: 0.09,
      }),
  },
  intoBattle() {
    playSound({
      from: 180,
      to: 1500,
      seconds: 0.42,
      wave: "sawtooth",
      volume: 0.1,
    })
    playSound({
      from: 90,
      to: 750,
      seconds: 0.42,
      wave: "square",
      volume: 0.07,
    })
  },
  begin() {
    playSound({ from: 90, to: 45, seconds: 0.5, wave: "sine", volume: 0.6 })
    playSound({ from: 660, to: 655, seconds: 0.4, volume: 0.1 })
    playSound({ from: 440, to: 437, seconds: 0.4, volume: 0.1 })
  },
  won: () =>
    [523, 659, 784].forEach((from) =>
      playSound({ from, to: from * 1.01, seconds: 0.7, volume: 0.1 }),
    ),
  beaten: () =>
    [220, 262, 311].forEach((from) =>
      playSound({ from, to: from / 2, seconds: 1.2, volume: 0.12 }),
    ),
} as const
