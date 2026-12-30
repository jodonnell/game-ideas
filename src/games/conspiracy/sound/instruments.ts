/*
 * The instruments. Each makes a whole note as a list of samples, from nothing but
 * arithmetic, so that playing it later costs next to nothing.
 */

type Samples = Float32Array<ArrayBuffer>

const TAU = 2 * Math.PI

const frequencyOf = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12)

/** Random numbers from -1 to 1 that are the same each time. */
const createNoise = (seed: number) => {
  let bits = (seed * 2654435761) | 1
  return () => {
    bits ^= bits << 13
    bits ^= bits >>> 17
    bits ^= bits << 5
    return bits / 2 ** 31
  }
}

/** Makes notes equally loud, whatever their pitch: by their first moments. */
const level = (samples: Samples, rate: number): Samples => {
  const heard = Math.min(samples.length, Math.floor(0.25 * rate))
  let power = 0
  let peak = 0
  for (let i = 0; i < samples.length; i += 1) {
    if (i < heard) power += samples[i] ** 2
    peak = Math.max(peak, Math.abs(samples[i]))
  }
  const scale = Math.min(0.2 / Math.sqrt(power / heard + 1e-12), 1.6 / peak)
  // The end fades out, so that it never clicks.
  const fade = Math.min(samples.length, Math.floor(0.02 * rate))
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] *= scale * Math.min(1, (samples.length - 1 - i) / fade)
  }
  return samples
}

type Peak = readonly [frequency: number, width: number, height: number]

/** How much a body lets through at a frequency. */
const resonance = (frequency: number, floor: number, peaks: readonly Peak[]) =>
  peaks.reduce(
    (sum, [middle, width, height]) =>
      sum + height / (1 + ((frequency - middle) / width) ** 2),
    floor,
  )

/** The wooden body of a stringed instrument, and the hill of its bridge. */
const WOOD: readonly Peak[] = [
  [280, 50, 1.6],
  [460, 70, 1.8],
  [720, 110, 1],
  [1150, 200, 0.8],
  [2500, 700, 0.9],
]

/** Rings at a few frequencies, as the body does when a string is plucked. */
const addBody = (samples: Samples, rate: number, peaks: readonly Peak[]) => {
  const dry = samples.slice()
  for (const [middle, width, height] of peaks) {
    const radius = Math.exp((-Math.PI * width) / rate)
    const turn = 2 * radius * Math.cos((TAU * middle) / rate)
    const gain = 0.5 * height * (1 - radius)
    let last = 0
    let before = 0
    for (let i = 0; i < dry.length; i += 1) {
      const out = gain * dry[i] + turn * last - radius * radius * before
      before = last
      last = out
      samples[i] += out
    }
  }
}

/** One plucked string: a burst that goes round and round, and dulls. */
const addString = (
  samples: Samples,
  rate: number,
  frequency: number,
  from: number,
  brightness: number,
  noise: () => number,
) => {
  const ringing = Math.min(2.4, 14 / frequency ** 0.45)
  const period = rate / frequency
  // Smoothing dulls a high string sooner, so it gets less. It takes some time too.
  const dulling = Math.min(0.5, 110 / frequency)
  const whole = Math.floor(period - dulling - 0.1)
  const rest = period - dulling - whole
  const pass = (1 - rest) / (1 + rest)
  const keep = 10 ** ((-3 * period) / rate / ringing)
  const line = new Float32Array(whole)
  let smooth = 0
  for (let i = 0; i < whole; i += 1) {
    smooth += brightness * (noise() - smooth)
    line[i] = smooth
  }
  // It is plucked near one end, which leaves out some of its overtones.
  const place = Math.max(1, Math.floor(whole * 0.17))
  const burst = line.slice()
  for (let i = 0; i < whole; i += 1) {
    line[i] = burst[i] - 0.9 * burst[(i + place) % whole]
  }
  let last = 0
  let passed = 0
  let head = 0
  let before = 0
  for (let i = Math.floor(from * rate); i < samples.length; i += 1) {
    const out = line[head]
    samples[i] += out
    const mean = out + dulling * (last - out)
    last = out
    passed = pass * (mean - passed) + before
    before = mean
    line[head] = keep * passed
    head = head + 1 === whole ? 0 : head + 1
  }
}

/** A few players who pluck almost at the same time. */
const pluck = (pitch: number, rate: number): Samples => {
  const frequency = frequencyOf(pitch)
  const seconds = Math.min(1.8, 0.5 + 60 / frequency)
  const samples = new Float32Array(Math.floor(seconds * rate))
  const noise = createNoise(pitch)
  const players = [
    { cents: 0, from: 0 },
    { cents: 4, from: 0.007 },
    { cents: -5, from: 0.013 },
  ]
  for (const { cents, from } of players) {
    const own = frequency * 2 ** (cents / 1200)
    addString(samples, rate, own, from, 0.32 + pitch / 260, noise)
  }
  addBody(samples, rate, WOOD)
  return level(samples, rate)
}

const TABLE = 2048

/** One turn of a wave with the overtones that a body lets through. */
const waveOf = (
  frequency: number,
  rate: number,
  loudnessOf: (overtone: number, frequency: number) => number,
) => {
  const wave = new Float32Array(TABLE + 1)
  const highest = Math.min(60, Math.floor((0.42 * rate) / frequency))
  for (let k = 1; k <= highest; k += 1) {
    const loudness = loudnessOf(k, k * frequency)
    // Begun at odd places, the overtones don't add up to one sharp peak.
    const phase = k * k * 0.7
    for (let i = 0; i < TABLE; i += 1) {
      wave[i] += loudness * Math.sin((TAU * k * i) / TABLE + phase)
    }
  }
  wave[TABLE] = wave[0]
  return wave
}

type Playing = Readonly<{
  seconds: number
  /** How far apart they are, in cents. */
  spread: number
  players: number
  /** In cents. */
  vibrato: number
  /** How far below the note they begin, in cents, and slide up to it. */
  scoop: number
  /** The loudness at a time in seconds. */
  loudness: (time: number) => number
}>

/** Some players on the same note, each a bit apart from the others. */
const playWave = (
  wave: Float32Array,
  frequency: number,
  rate: number,
  { seconds, spread, players, vibrato, scoop, loudness }: Playing,
): Samples => {
  const samples = new Float32Array(Math.floor(seconds * rate))
  /** The pitch changes too slowly to work it out for every sample. */
  const block = 32
  for (let player = 0; player < players; player += 1) {
    const middle = players === 1 ? 0 : player / (players - 1) - 0.5
    const pace = 5.1 + 0.45 * player
    let place = (player * 577) % TABLE
    for (let from = 0; from < samples.length; from += block) {
      const time = from / rate
      const cents =
        2 * spread * middle -
        scoop * Math.exp(-time / 0.02) +
        vibrato *
          Math.min(1, Math.max(0, (time - 0.08) / 0.25)) *
          Math.sin(TAU * pace * time + player * 2)
      const turn = (TABLE * frequency * 2 ** (cents / 1200)) / rate
      const to = Math.min(samples.length, from + block)
      for (let i = from; i < to; i += 1) {
        const whole = place | 0
        const value = wave[whole]
        samples[i] += value + (place - whole) * (wave[whole + 1] - value)
        place += turn
        if (place >= TABLE) place -= TABLE
      }
    }
  }
  let now = loudness(0)
  for (let from = 0; from < samples.length; from += block) {
    const next = loudness((from + block) / rate)
    const to = Math.min(samples.length, from + block)
    for (let i = from; i < to; i += 1) {
      samples[i] *= now + ((next - now) * (i - from)) / block
    }
    now = next
  }
  return samples
}

/** Adds a hiss between two frequencies, which dies away. */
const addHiss = (
  samples: Samples,
  rate: number,
  loudness: number,
  low: number,
  high: number,
  seconds: number,
  seed: number,
) => {
  const noise = createNoise(seed)
  const open = 1 - Math.exp((-TAU * high) / rate)
  const shut = 1 - Math.exp((-TAU * low) / rate)
  const fall = Math.exp(-1 / (seconds * rate))
  let bright = 0
  let dull = 0
  let now = loudness
  for (let i = 0; i < samples.length && now > 1e-5; i += 1) {
    bright += open * (noise() - bright)
    dull += shut * (bright - dull)
    samples[i] += now * (bright - dull)
    now *= fall
  }
}

const rise = (time: number, seconds: number) =>
  time >= seconds ? 1 : Math.sin((Math.PI / 2) * (time / seconds))

const stringWave = (frequency: number, rate: number) =>
  waveOf(
    frequency,
    rate,
    (k, at) => (resonance(at, 0.35, WOOD) / k) * Math.min(1, 3800 / at),
  )

/** Violins, violas and cellos with their bows, biting into each note. */
const bow = (pitch: number, rate: number): Samples => {
  const frequency = frequencyOf(pitch)
  const samples = playWave(stringWave(frequency, rate), frequency, rate, {
    seconds: 1.3,
    spread: 9,
    players: 5,
    vibrato: 11,
    scoop: 18,
    loudness: (time) =>
      rise(time, 0.022) * (0.62 + 0.38 * Math.exp(-time / 0.09)),
  })
  addHiss(samples, rate, 1.1, 900, 5200, 0.03, pitch)
  return level(samples, rate)
}

/** The same, but with the bows going to and fro as fast as they can. */
const shiver = (pitch: number, rate: number): Samples => {
  const frequency = frequencyOf(pitch)
  const samples = playWave(stringWave(frequency, rate), frequency, rate, {
    seconds: 1,
    spread: 11,
    players: 5,
    vibrato: 6,
    scoop: 0,
    loudness: (time) =>
      rise(time, 0.03) *
      (0.55 + 0.45 * Math.abs(Math.cos(Math.PI * 13 * time))),
  })
  addHiss(samples, rate, 0.5, 1200, 6000, 0.3, pitch)
  return level(samples, rate)
}

/** The nose of a bassoon: two peaks that stay, whatever it plays. */
const REED: readonly Peak[] = [
  [470, 130, 3],
  [1180, 220, 1.1],
  [2300, 500, 0.25],
]

const bassoon = (pitch: number, rate: number): Samples => {
  const frequency = frequencyOf(pitch)
  const wave = waveOf(
    frequency,
    rate,
    (k, at) => resonance(at, 0.12, REED) / k ** 0.35 / (1 + (at / 2600) ** 2),
  )
  const samples = playWave(wave, frequency, rate, {
    seconds: 1.1,
    spread: 0,
    players: 1,
    vibrato: 9,
    scoop: 45,
    loudness: (time) =>
      rise(time, 0.016) * (0.7 + 0.3 * Math.exp(-time / 0.07)),
  })
  addHiss(samples, rate, 1.2, 700, 3000, 0.012, pitch)
  return level(samples, rate)
}

/** Horns and trombones, which open up with a blare and then hold back. */
const blow = (
  pitch: number,
  rate: number,
  seconds: number,
  blare: number,
  loudness: (time: number) => number,
): Samples => {
  const frequency = frequencyOf(pitch)
  const wave = waveOf(
    frequency,
    rate,
    (k, at) => resonance(at, 0.4, [[620, 380, 1.4]]) / k ** 0.55,
  )
  const samples = playWave(wave, frequency, rate, {
    seconds,
    spread: 6,
    players: 3,
    vibrato: 3,
    scoop: 60,
    loudness,
  })
  // The harder they blow, the more overtones come out.
  let first = 0
  let second = 0
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / rate
    const strength = rise(time, 0.045) * (0.45 + 0.55 * Math.exp(-time / 0.16))
    const open = Math.min(0.9, (TAU * (250 + blare * strength)) / rate)
    first += open * (samples[i] - first)
    second += open * (first - second)
    samples[i] = second
  }
  return level(samples, rate)
}

const horn = (pitch: number, rate: number) =>
  blow(
    pitch,
    rate,
    1.4,
    3400,
    (time) => rise(time, 0.03) * (0.68 + 0.32 * Math.exp(-time / 0.13)),
  )

/** One long, soft note from far away. */
const call = (pitch: number, rate: number) =>
  blow(
    pitch,
    rate,
    5,
    1500,
    (time) => rise(time, 0.06) * Math.exp(-time / 2) * rise(5 - time, 1.5),
  )

/** A shrill little flute on top of it all. */
const piccolo = (pitch: number, rate: number): Samples => {
  const frequency = frequencyOf(pitch)
  const wave = waveOf(frequency, rate, (k) => [0, 1, 0.32, 0.12, 0.04][k] ?? 0)
  const samples = playWave(wave, frequency, rate, {
    seconds: 0.8,
    spread: 0,
    players: 1,
    vibrato: 14,
    scoop: 30,
    loudness: (time) =>
      rise(time, 0.014) * (0.75 + 0.25 * Math.exp(-time / 0.05)),
  })
  addHiss(samples, rate, 0.7, 2500, 7000, 0.02, pitch)
  return level(samples, rate)
}

type Ring = readonly [ratio: number, loudness: number, seconds: number]

/** Things that are hit ring at a few frequencies, each dying away by itself. */
const addRings = (
  samples: Samples,
  rate: number,
  frequency: number,
  rings: readonly Ring[],
  /** How much higher it begins, as skins do that are hit hard. */
  bend = 0,
) => {
  rings.forEach(([ratio, loudness, seconds], ring) => {
    if (ratio * frequency > 0.45 * rate) return
    const fall = Math.exp(-1 / (seconds * rate))
    if (bend === 0) {
      // Each sample follows from the two before, which is much faster than a sine.
      const turn = (TAU * frequency * ratio) / rate
      const lasts = Math.min(
        samples.length,
        Math.log(1e-5 / Math.abs(loudness)) / Math.log(fall),
      )
      const next = 2 * fall * Math.cos(turn)
      const back = fall * fall
      let one = loudness * Math.sin(ring * 1.3)
      let two = loudness * fall * Math.sin(ring * 1.3 + turn)
      for (let i = 0; i < lasts; i += 1) {
        samples[i] += one
        const three = next * two - back * one
        one = two
        two = three
      }
      return
    }
    const settle = Math.exp(-1 / (0.03 * rate))
    let now = loudness
    let sharp = bend
    let place = ring * 1.3
    for (let i = 0; i < samples.length && now > 1e-5; i += 1) {
      samples[i] += now * Math.sin(place)
      place += (TAU * frequency * ratio * (1 + sharp)) / rate
      now *= fall
      sharp *= settle
    }
  })
}

/** A spoon that hits something of iron: it has a pitch, and a bite. */
const pan = (pitch: number, rate: number): Samples => {
  const samples = new Float32Array(Math.floor(0.9 * rate))
  const ringing = Math.min(0.5, 180 / frequencyOf(pitch))
  addRings(samples, rate, frequencyOf(pitch), [
    [1, 1, ringing],
    [1.004, 0.5, ringing],
    [2.76, 0.55, 0.4 * ringing],
    [4.07, 0.22, 0.3 * ringing],
    [5.4, 0.3, 0.2 * ringing],
    [8.93, 0.16, 0.09 * ringing],
  ])
  addHiss(samples, rate, 1.4, 1800, 9000, 0.006, pitch)
  return level(samples, rate)
}

const timpani = (pitch: number, rate: number): Samples => {
  const samples = new Float32Array(Math.floor(1.5 * rate))
  const rings: readonly Ring[] = [
    [1, 1, 0.42],
    [1.504, 0.62, 0.34],
    [1.742, 0.2, 0.2],
    [2, 0.4, 0.26],
    [2.245, 0.12, 0.15],
    [2.494, 0.25, 0.18],
    [0.63, 0.35, 0.06],
  ]
  addRings(samples, rate, frequencyOf(pitch), rings, 0.05)
  addHiss(samples, rate, 2.2, 120, 1400, 0.012, pitch)
  return level(samples, rate)
}

/** The big drum. It has no pitch to speak of. */
const boom = (rate: number): Samples => {
  const samples = new Float32Array(Math.floor(0.9 * rate))
  addRings(
    samples,
    rate,
    52,
    [
      [1, 1, 0.22],
      [1.7, 0.6, 0.12],
      [2.6, 0.35, 0.07],
    ],
    0.6,
  )
  addHiss(samples, rate, 2.5, 60, 900, 0.03, 7)
  return level(samples, rate)
}

/** Two brass plates, clashed. The spread of their rings has no pitch at all. */
const cymbal = (rate: number): Samples => {
  const samples = new Float32Array(Math.floor(2.2 * rate))
  const noise = createNoise(11)
  const rings = Array.from({ length: 46 }, (_, i): Ring => {
    const ratio = 1 + i * 0.52 + 0.4 * noise()
    return [ratio, 0.05 + 0.04 * noise(), 0.75 / (1 + i * 0.05)]
  })
  addRings(samples, rate, 385, rings)
  addHiss(samples, rate, 1.1, 2600, 11000, 0.34, 12)
  addHiss(samples, rate, 1.6, 5200, 15000, 0.09, 13)
  addHiss(samples, rate, 1.3, 400, 2600, 0.05, 14)
  return level(samples, rate)
}

/** A soft shoe on stone. */
const footfall = (rate: number): Samples => {
  const samples = new Float32Array(Math.floor(0.16 * rate))
  addRings(samples, rate, 96, [[1, 1, 0.03]], 0.5)
  addHiss(samples, rate, 1.5, 250, 1900, 0.018, 21)
  return level(samples, rate)
}

/** A cymbal that is rubbed with sticks, louder and louder. */
const swell = (rate: number): Samples => {
  const seconds = 1.9
  const samples = new Float32Array(Math.floor(seconds * rate))
  addHiss(samples, rate, 1, 1500, 12000, 99, 31)
  addHiss(samples, rate, 0.8, 300, 2000, 99, 32)
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / rate
    const shiver = 0.8 + 0.2 * Math.sin(TAU * 19 * time)
    samples[i] *= 0.5 * shiver * (time / seconds) ** 2.2
  }
  return samples
}

/** A tone that goes from one pitch to another, like a drop or a whistle. */
const addSlide = (
  samples: Samples,
  rate: number,
  {
    from,
    to,
    begin,
    seconds,
    loudness,
  }: Readonly<{
    from: number
    to: number
    begin: number
    seconds: number
    loudness: number
  }>,
) => {
  const first = Math.floor(begin * rate)
  const count = Math.min(Math.floor(seconds * rate), samples.length - first)
  let place = 0
  for (let i = 0; i < count; i += 1) {
    const share = i / count
    place += (TAU * from * (to / from) ** share) / rate
    const now = loudness * Math.sin(Math.PI * share ** 0.6)
    samples[first + i] += now * (Math.sin(place) + 0.25 * Math.sin(2 * place))
  }
}

/** Down in one: two drops in a throat. */
const gulp = (rate: number): Samples => {
  const samples = new Float32Array(Math.floor(0.42 * rate))
  addHiss(samples, rate, 0.8, 200, 1600, 0.02, 41)
  for (const [from, to, begin, seconds] of [
    [520, 130, 0, 0.13],
    [210, 420, 0.15, 0.09],
    [380, 95, 0.24, 0.15],
  ]) {
    addSlide(samples, rate, { from, to, begin, seconds, loudness: 1 })
  }
  return level(samples, rate)
}

/** Lips that pop, and a whistle of something that flies away. */
const spit = (rate: number): Samples => {
  const samples = new Float32Array(Math.floor(0.5 * rate))
  addRings(samples, rate, 170, [[1, 1.4, 0.03]], 1.5)
  addHiss(samples, rate, 2.2, 700, 6000, 0.035, 42)
  addSlide(samples, rate, {
    from: 480,
    to: 1500,
    begin: 0.03,
    seconds: 0.42,
    loudness: 0.35,
  })
  return level(samples, rate)
}

/** An old accordion that somebody sits down on. */
const squeeze = (pitch: number, rate: number): Samples => {
  const frequency = frequencyOf(pitch)
  const wave = waveOf(
    frequency,
    rate,
    (k, at) => resonance(at, 0.3, [[900, 500, 1.2]]) / k ** 0.8,
  )
  const samples = playWave(wave, frequency, rate, {
    seconds: 1.6,
    spread: 22,
    players: 3,
    vibrato: 0,
    scoop: -120,
    loudness: (time) => rise(time, 0.02) * Math.exp(-time / 0.9),
  })
  addHiss(samples, rate, 0.5, 500, 3000, 0.25, pitch)
  return level(samples, rate)
}

/** A mattress, or a very fat belly: its tone goes up and down as it swings. */
const spring = (pitch: number, rate: number): Samples => {
  const samples = new Float32Array(Math.floor(0.9 * rate))
  const frequency = frequencyOf(pitch)
  let place = 0
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / rate
    // It swings faster and faster, and less and less.
    const swing = Math.sin(TAU * (7 * time + 5 * time * time))
    const bend = 1 + 0.42 * swing * Math.exp(-time / 0.3)
    place += (TAU * frequency * bend) / rate
    const wah = 0.5 + 0.5 * swing
    const tone =
      Math.sin(place) + 0.5 * Math.sin(2 * place) + wah * Math.sin(5 * place)
    samples[i] = tone * rise(time, 0.004) * Math.exp(-time / 0.24)
  }
  return level(samples, rate)
}

/** A bird that isn't used to such tunes: it slides up to each tone, and trills it. */
const bird = (pitch: number, rate: number): Samples => {
  const samples = new Float32Array(Math.floor(0.24 * rate))
  const frequency = frequencyOf(pitch)
  let place = 0
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / rate
    const slide = 1 - 0.24 * Math.exp(-time / 0.012)
    const trill = 1 + 0.022 * Math.sin(TAU * 34 * time) * rise(time, 0.05)
    place += (TAU * frequency * slide * trill) / rate
    const tone = Math.sin(place) + 0.12 * Math.sin(2 * place)
    samples[i] = tone * rise(time, 0.01) * Math.exp(-time / 0.07)
  }
  return level(samples, rate)
}

/** A prong of a fork, held at one end and let go. */
const tine = (pitch: number, rate: number): Samples => {
  const samples = new Float32Array(Math.floor(1 * rate))
  const frequency = frequencyOf(pitch)
  addRings(samples, rate, frequency, [
    [1, 1, 0.2],
    [2.02, 0.5, 0.16],
    [6.27, 0.35, 0.07],
  ])
  // It hits the table edge as it swings, and slower towards the end.
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / rate
    const turns = 26 * time - 7 * time * time
    samples[i] *= 0.25 + 0.75 * Math.abs(Math.cos(Math.PI * turns))
  }
  addHiss(samples, rate, 1.2, 1800, 8000, 0.008, pitch)
  return level(samples, rate)
}

/** Leather wings all around one's head, and squeaks. */
const flutter = (rate: number): Samples => {
  const samples = new Float32Array(Math.floor(0.7 * rate))
  addHiss(samples, rate, 2, 500, 3200, 0.4, 61)
  for (let i = 0; i < samples.length; i += 1) {
    const beat = Math.sin(Math.PI * 21 * (i / rate)) ** 4
    samples[i] *= 0.1 + 0.9 * beat
  }
  for (const [begin, from] of [
    [0.02, 2300],
    [0.16, 2900],
    [0.27, 2100],
    [0.41, 2600],
  ]) {
    addSlide(samples, rate, {
      from,
      to: from * 1.35,
      begin,
      seconds: 0.07,
      loudness: 0.45,
    })
  }
  return level(samples, rate)
}

/** A pot, and then its pieces, one after the other. */
const crockery = (rate: number): Samples => {
  const samples = new Float32Array(Math.floor(0.9 * rate))
  const noise = createNoise(51)
  addHiss(samples, rate, 2.4, 1500, 9000, 0.02, 52)
  for (let piece = 0; piece < 15; piece += 1) {
    const from = piece < 5 ? 0 : 0.05 + 0.55 * noise() ** 2
    const part = samples.subarray(Math.floor(from * rate))
    const pitch = 1500 + 1400 * Math.abs(noise())
    const loud = piece < 5 ? 0.6 : 0.5 * (1 - from)
    addRings(part, rate, pitch, [
      [1, loud, 0.03],
      [1.83, 0.6 * loud, 0.02],
      [2.71, 0.4 * loud, 0.012],
    ])
  }
  return level(samples, rate)
}

/** The echo of a hall inside a mountain, for one ear. */
export const echo = (rate: number, seed: number): Samples => {
  const samples = new Float32Array(Math.floor(2.1 * rate))
  const noise = createNoise(seed)
  let dull = 0
  for (let i = 0; i < samples.length; i += 1) {
    const time = i / rate
    // Stone swallows the high tones first.
    const open = 0.5 * Math.exp(-time / 0.7) + 0.06
    dull += open * (noise() - dull)
    samples[i] = dull * Math.exp(-time / 0.42) * Math.min(1, time / 0.012)
  }
  for (const [time, loudness] of [
    [0.017, 0.5],
    [0.029, -0.4],
    [0.043, 0.34],
    [0.067, -0.26],
  ]) {
    samples[Math.floor((time + 0.0013 * (seed % 5)) * rate)] += loudness
  }
  return samples
}

const INSTRUMENTS = {
  pluck,
  bow,
  shiver,
  bassoon,
  horn,
  call,
  piccolo,
  pan,
  timpani,
  boom: (_: number, rate: number) => boom(rate),
  cymbal: (_: number, rate: number) => cymbal(rate),
  footfall: (_: number, rate: number) => footfall(rate),
  swell: (_: number, rate: number) => swell(rate),
  squeeze,
  spring,
  tine,
  bird,
  flutter: (_: number, rate: number) => flutter(rate),
  gulp: (_: number, rate: number) => gulp(rate),
  spit: (_: number, rate: number) => spit(rate),
  crockery: (_: number, rate: number) => crockery(rate),
}

/** Makes a note, at so many samples a second. */
export const render = (
  instrument: keyof typeof INSTRUMENTS,
  pitch: number,
  rate: number,
): Samples => INSTRUMENTS[instrument](pitch, rate)
