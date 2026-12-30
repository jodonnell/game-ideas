import { playSound } from "@/src/session/sound"

type Note = Parameters<typeof playSound>[0] & Readonly<{ after?: number }>

const SOUNDS = {
  shoot: [{ from: 880, to: 260, seconds: 0.07, volume: 0.07 }],
  hit: [{ from: 210, to: 90, seconds: 0.06, wave: "square", volume: 0.05 }],
  chip: [
    { from: 520, to: 90, seconds: 0.16, wave: "square", volume: 0.1 },
    { from: 240, to: 50, seconds: 0.25, volume: 0.3 },
  ],
  eyeHit: [
    { from: 1250, to: 300, seconds: 0.14, volume: 0.2 },
    { from: 200, to: 60, seconds: 0.16, wave: "square", volume: 0.12 },
  ],
  jump: [{ from: 240, to: 560, seconds: 0.11, wave: "sine", volume: 0.12 }],
  dodge: [
    { from: 520, to: 1500, seconds: 0.13, wave: "sine", volume: 0.13 },
    { from: 780, to: 2200, seconds: 0.1, wave: "sine", volume: 0.07, after: 4 },
  ],
  /** Somebody else is awake as well. */
  bird: [
    { from: 2300, to: 3100, seconds: 0.07, wave: "sine", volume: 0.05 },
    {
      from: 3000,
      to: 2400,
      seconds: 0.08,
      wave: "sine",
      volume: 0.05,
      after: 6,
    },
    {
      from: 2500,
      to: 3300,
      seconds: 0.07,
      wave: "sine",
      volume: 0.05,
      after: 13,
    },
  ],
  creak: [
    { from: 210, to: 150, seconds: 0.12, wave: "sawtooth", volume: 0.035 },
    {
      from: 170,
      to: 235,
      seconds: 0.16,
      wave: "sawtooth",
      volume: 0.03,
      after: 8,
    },
  ],
  foot: [{ from: 150, to: 80, seconds: 0.035, volume: 0.045 }],
  land: [{ from: 130, to: 60, seconds: 0.07, volume: 0.14 }],
  hurt: [
    { from: 420, to: 60, seconds: 0.4, wave: "sawtooth", volume: 0.2 },
    { from: 150, to: 40, seconds: 0.3, wave: "square", volume: 0.16 },
  ],
  laugh: [28, 38, 48, 58].map((after, i) => ({
    from: 150 - i * 9,
    to: 78,
    seconds: 0.13,
    wave: "sawtooth" as const,
    volume: 0.13,
    after,
  })),
  slam: [
    { from: 130, to: 26, seconds: 0.55, volume: 0.6 },
    { from: 70, to: 22, seconds: 0.4, wave: "sawtooth", volume: 0.25 },
    { from: 320, to: 50, seconds: 0.12, wave: "square", volume: 0.08 },
  ],
  crash: [
    { from: 170, to: 34, seconds: 0.4, volume: 0.5 },
    { from: 500, to: 80, seconds: 0.1, wave: "square", volume: 0.09 },
  ],
  peek: [
    { from: 190, to: 240, seconds: 0.16, wave: "triangle", volume: 0.16 },
    {
      from: 240,
      to: 200,
      seconds: 0.18,
      wave: "triangle",
      volume: 0.14,
      after: 18,
    },
  ],
  sees: [{ from: 260, to: 980, seconds: 0.14, wave: "triangle", volume: 0.2 }],
  coming: [
    { from: 34, to: 62, seconds: 0.8, wave: "sawtooth", volume: 0.2 },
    { from: 1300, to: 180, seconds: 0.62, wave: "sine", volume: 0.08 },
  ],
  roll: [
    { from: 45, to: 150, seconds: 0.75, wave: "sawtooth", volume: 0.16 },
    { from: 50, to: 162, seconds: 0.75, wave: "sawtooth", volume: 0.1 },
  ],
  leapSign: [
    { from: 300, to: 110, seconds: 0.5, volume: 0.2 },
    { from: 660, to: 660, seconds: 0.08, wave: "square", volume: 0.05 },
    {
      from: 660,
      to: 660,
      seconds: 0.08,
      wave: "square",
      volume: 0.05,
      after: 12,
    },
  ],
  leap: [{ from: 90, to: 420, seconds: 0.35, volume: 0.25 }],
  stones: [0, 9, 18, 27].map((after) => ({
    from: 95,
    to: 55,
    seconds: 0.13,
    wave: "square" as const,
    volume: 0.13,
    after,
  })),
  stoneBreaks: [{ from: 260, to: 45, seconds: 0.22, volume: 0.3 }],
  roar: [
    { from: 70, to: 210, seconds: 0.25, wave: "sawtooth", volume: 0.22 },
    {
      from: 210,
      to: 48,
      seconds: 0.7,
      wave: "sawtooth",
      volume: 0.24,
      after: 13,
    },
    {
      from: 223,
      to: 51,
      seconds: 0.7,
      wave: "sawtooth",
      volume: 0.2,
      after: 13,
    },
  ],
  /** It is over a moment before the boss breaks: then nothing is heard. */
  breaking: [
    { from: 60, to: 900, seconds: 0.72, wave: "sawtooth", volume: 0.12 },
    { from: 63, to: 940, seconds: 0.72, volume: 0.2 },
  ],
  broken: [
    { from: 200, to: 20, seconds: 1.4, volume: 0.62 },
    { from: 900, to: 30, seconds: 0.5, wave: "square", volume: 0.12 },
    { from: 90, to: 20, seconds: 1.2, wave: "sawtooth", volume: 0.25 },
  ],
  won: [392, 523, 659, 784, 1047].map((pitch, i) => ({
    from: pitch,
    to: pitch,
    seconds: 0.5,
    volume: 0.2,
    after: 45 + i * 6,
  })),
  lost: [294, 277, 262, 196].map((pitch, i) => ({
    from: pitch,
    to: pitch * 0.97,
    seconds: 0.5,
    volume: 0.22,
    after: 40 + i * 13,
  })),
} satisfies Record<string, readonly Note[]>

/** Plays made-up sounds, of notes that may come some steps later. */
export const createSounds = () => {
  let played = 0
  let toCome: Readonly<{ note: Note; stepsLeft: number }>[] = []
  return {
    play(name: keyof typeof SOUNDS) {
      const notes: readonly Note[] = SOUNDS[name]
      // A little higher or lower each time, as a shot is heard so often.
      played += 1
      const pitch = 1 + 0.07 * Math.sin(played * 2.4)
      for (const each of notes) {
        const note = { ...each, from: each.from * pitch, to: each.to * pitch }
        if (note.after) toCome.push({ note, stepsLeft: note.after })
        else playSound(note)
      }
    },
    /** Nothing that was still to come is heard. */
    hush() {
      toCome = []
    },
    step() {
      toCome = toCome.map(({ note, stepsLeft }) => ({
        note,
        stepsLeft: stepsLeft - 1,
      }))
      for (const { note, stepsLeft } of toCome) {
        if (stepsLeft === 0) playSound(note)
      }
      toCome = toCome.filter(({ stepsLeft }) => stepsLeft > 0)
    },
  }
}
