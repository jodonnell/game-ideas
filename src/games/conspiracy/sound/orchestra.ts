import { ACCIDENTS, SCORE, type Note } from "../sim/rules"
import {
  arrange,
  isOwn,
  levelOf,
  type Instrument,
  type Sound,
} from "./arrangement"
import * as instruments from "./instruments"

/** Where each sits, from -1 at the left to 1 at the right. */
const SEATS: Readonly<Record<Instrument, number>> = {
  pluck: -0.1,
  bow: -0.35,
  shiver: -0.45,
  bassoon: 0.25,
  horn: 0.45,
  call: 0,
  piccolo: 0.15,
  pan: 0.1,
  timpani: 0.3,
  boom: 0,
  cymbal: 0.2,
  swell: 0.2,
  footfall: 0,
  gulp: 0,
  spit: 0,
  squeeze: 0,
  crockery: 0,
  spring: 0,
  tine: 0,
  bird: 0.45,
  flutter: 0,
}

/** All that may be heard, as early as it may be */
const EXPECTED = [...SCORE, ...ACCIDENTS].sort((a, b) => a.at - b.at)

/** Every sound that was made so far, as making one takes some milliseconds. */
const made = new Map<string, AudioBuffer>()

type Asked = Pick<Sound, "instrument" | "pitch">

const keyOf = ({ instrument, pitch }: Asked, rate: number) =>
  `${instrument} ${pitch} ${rate}`

const toBuffer = (channels: readonly Float32Array[], sampleRate: number) => {
  const buffer = new AudioBuffer({
    length: channels[0].length,
    numberOfChannels: channels.length,
    sampleRate,
  })
  channels.forEach((samples, i) => buffer.getChannelData(i).set(samples))
  return buffer
}

const make = (asked: Asked, rate: number): AudioBuffer => {
  const key = keyOf(asked, rate)
  const known = made.get(key)
  if (known) return known
  const samples = instruments.render(asked.instrument, asked.pitch ?? 0, rate)
  const buffer = toBuffer([samples], rate)
  made.set(key, buffer)
  return buffer
}

/** Many play these together, and never quite at the same time. */
const SECTIONS: ReadonlySet<Instrument> = new Set(["bow", "shiver", "horn"])
/** By how much a note differs from the same one before: people play it. */
const APART = { cents: 5, loudness: 0.12, seconds: 0.012 }

/** How many ways of playing there are, from soft to loud, that sound different */
const TOUCHES = 12

/** How soon a note dies away once it is let go, in seconds. */
const RELEASE = 0.035

/** Leaves all as it is up to `KNEE`, and bends what is louder, so that none clips. */
const KNEE = 0.7
const TOP = 0.97
const createCeiling = () => {
  const curve = new Float32Array(2049)
  for (let i = 0; i < curve.length; i += 1) {
    const sample = (4 * i) / (curve.length - 1) - 2
    const size = Math.abs(sample)
    const room = TOP - KNEE
    curve[i] =
      size <= KNEE
        ? sample
        : Math.sign(sample) * (KNEE + room * Math.tanh((size - KNEE) / room))
  }
  return curve
}

export type Orchestra = Readonly<{
  /** Plays a note at a time of the context's clock. */
  play: (note: Note, time: number) => void
  /** Makes the next sound that may be needed, until there are none left. */
  prepare: () => void
  stop: () => void
}>

/** The instruments, in the hall of a mountain. */
export const createOrchestra = (context: BaseAudioContext): Orchestra => {
  const rate = context.sampleRate
  const all = context.createGain()
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -9
  limiter.knee.value = 6
  limiter.ratio.value = 8
  limiter.attack.value = 0.002
  limiter.release.value = 0.12
  all.gain.value = 0.8
  // The curve is for twice full scale, so what comes in is halved first.
  const half = context.createGain()
  half.gain.value = 0.5
  const ceiling = context.createWaveShaper()
  ceiling.curve = createCeiling()
  all.connect(limiter).connect(half).connect(ceiling)
  ceiling.connect(context.destination)

  const hall = context.createConvolver()
  hall.buffer = toBuffer(
    [instruments.echo(rate, 1), instruments.echo(rate, 2)],
    rate,
  )
  hall.connect(all)

  const seats = new Map(
    Object.entries(SEATS).map(([instrument, place]) => {
      const seat = context.createStereoPanner()
      seat.pan.value = place
      seat.connect(all)
      return [instrument, seat]
    }),
  )

  /**
   * Where notes of about the same force go. They share it, as each connection that is
   * made holds up the sound for a moment, and with four for every note, blocks of it
   * were left out now and then.
   */
  const ways = new Map<string, AudioNode>()
  const wayFor = (instrument: Instrument, force: number): AudioNode => {
    const touch = Math.round(force * TOUCHES) / TOUCHES
    const key = `${instrument} ${touch}`
    const known = ways.get(key)
    if (known) return known
    // Whatever is played softly sounds duller too.
    const tone = context.createBiquadFilter()
    tone.type = "lowpass"
    tone.Q.value = 0.3
    tone.frequency.value = 900 + 15000 * touch ** 2
    // What is soft is heard from further away.
    const distance = context.createGain()
    distance.gain.value = 0.42 - 0.27 * touch
    tone.connect(seats.get(instrument) ?? all)
    tone.connect(distance).connect(hall)
    ways.set(key, tone)
    return tone
  }

  const playSound = (sound: Sound, note: Note, from: number) => {
    const { volume, length, fall = 0, late = 0 } = sound
    const { force, voice } = note
    const isSection = SECTIONS.has(sound.instrument) && !isOwn(voice)
    const time = from + late + (isSection ? APART.seconds * Math.random() : 0)
    const source = context.createBufferSource()
    source.buffer = make(sound, rate)
    const loudness = context.createGain()
    loudness.gain.value =
      volume *
      levelOf(note) *
      force ** 1.3 *
      (1 + APART.loudness * (Math.random() - 0.5))
    source.detune.value = 2 * APART.cents * (Math.random() - 0.5)
    if (length !== undefined) {
      loudness.gain.setTargetAtTime(0, time + length, RELEASE)
    }
    if (fall !== 0) {
      source.playbackRate.setValueAtTime(1, time)
      source.playbackRate.exponentialRampToValueAtTime(
        2 ** (-fall / 12),
        time + (length ?? 1),
      )
    }
    source.connect(loudness).connect(wayFor(sound.instrument, force))
    source.start(time)
    if (length !== undefined) source.stop(time + length + 7 * RELEASE)
  }

  let prepared = 0
  return {
    play(note, time) {
      for (const sound of arrange(note)) playSound(sound, note, time)
    },
    prepare() {
      while (prepared < EXPECTED.length) {
        const missing = arrange(EXPECTED[prepared]).find(
          (sound) => !made.has(keyOf(sound, rate)),
        )
        if (missing) {
          make(missing, rate)
          return
        }
        prepared += 1
      }
    },
    stop: () => all.disconnect(),
  }
}
