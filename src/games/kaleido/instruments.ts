/*
 * Everything that sounds is made here from oscillators and noise. Each instrument
 * plays one note at an exact time, in seconds of the audio clock.
 */

const pitch = (semitones: number) => 220 * 2 ** (semitones / 12)

export const createInstruments = (audio: BaseAudioContext) => {
  const noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1

  /** A loudness that is there at once and dies away. */
  const fading = (
    at: number,
    volume: number,
    seconds: number,
    attack = 0.002,
  ) => {
    const gain = audio.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(volume, at + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + seconds)
    return gain
  }
  const tone = (
    type: OscillatorType,
    frequency: number,
    at: number,
    seconds: number,
  ) => {
    const oscillator = audio.createOscillator()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, at)
    oscillator.start(at)
    oscillator.stop(at + seconds + 0.05)
    return oscillator
  }
  const hiss = (at: number, seconds: number) => {
    const source = audio.createBufferSource()
    source.buffer = noise
    source.loop = true
    source.start(at, Math.random())
    source.stop(at + seconds + 0.05)
    return source
  }
  const filter = (type: BiquadFilterType, frequency: number, q = 0.7) => {
    const made = audio.createBiquadFilter()
    made.type = type
    made.frequency.value = frequency
    made.Q.value = q
    return made
  }

  return {
    kick(to: AudioNode, at: number, volume: number) {
      const body = tone("sine", 160, at, 0.32)
      body.frequency.exponentialRampToValueAtTime(48, at + 0.09)
      body.connect(fading(at, volume, 0.3)).connect(to)
      hiss(at, 0.02)
        .connect(filter("highpass", 3000))
        .connect(fading(at, volume * 0.25, 0.015))
        .connect(to)
    },
    clap(to: AudioNode, at: number, volume: number) {
      for (const late of [0, 0.012, 0.024]) {
        hiss(at + late, 0.16)
          .connect(filter("bandpass", 1700, 1.1))
          .connect(fading(at + late, volume, late === 0.024 ? 0.16 : 0.02))
          .connect(to)
      }
    },
    hat(to: AudioNode, at: number, volume: number, seconds = 0.035) {
      hiss(at, seconds)
        .connect(filter("highpass", 8200))
        .connect(fading(at, volume, seconds))
        .connect(to)
    },
    bass(
      to: AudioNode,
      at: number,
      note: number,
      seconds: number,
      volume: number,
    ) {
      const low = filter("lowpass", 900, 5)
      low.frequency.setValueAtTime(1100, at)
      low.frequency.exponentialRampToValueAtTime(160, at + seconds)
      const loudness = fading(at, volume, seconds, 0.004)
      low.connect(loudness).connect(to)
      tone("sawtooth", pitch(note), at, seconds).connect(low)
      tone("sine", pitch(note), at, seconds).connect(loudness)
    },
    /** A bell of glass: a tone that another one, out of tune with it, makes ring. */
    glass(
      to: AudioNode,
      at: number,
      note: number,
      volume: number,
      seconds = 0.5,
    ) {
      const frequency = pitch(note)
      const body = tone("sine", frequency, at, seconds)
      const ring = tone("sine", frequency * 3.52, at, seconds)
      ring.connect(fading(at, frequency * 2.4, 0.18)).connect(body.frequency)
      body.connect(fading(at, volume, seconds)).connect(to)
      tone("triangle", frequency * 2, at, seconds)
        .connect(fading(at, volume * 0.25, seconds * 0.4))
        .connect(to)
    },
    pluck(to: AudioNode, at: number, note: number, volume: number) {
      const low = filter("lowpass", 2600, 3)
      low.frequency.setValueAtTime(3600, at)
      low.frequency.exponentialRampToValueAtTime(500, at + 0.16)
      low.connect(fading(at, volume, 0.18)).connect(to)
      for (const detuned of [-7, 7]) {
        const voice = tone("sawtooth", pitch(note), at, 0.18)
        voice.detune.value = detuned
        voice.connect(low)
      }
    },
    pad(
      to: AudioNode,
      at: number,
      notes: readonly number[],
      seconds: number,
      volume: number,
    ) {
      const low = filter("lowpass", 700, 0.5)
      low.frequency.setValueAtTime(500, at)
      low.frequency.linearRampToValueAtTime(1500, at + seconds)
      const loudness = audio.createGain()
      loudness.gain.setValueAtTime(0, at)
      loudness.gain.linearRampToValueAtTime(volume, at + 0.15)
      loudness.gain.setValueAtTime(volume, at + seconds - 0.1)
      loudness.gain.linearRampToValueAtTime(0, at + seconds + 0.04)
      low.connect(loudness).connect(to)
      for (const note of notes) {
        for (const detuned of [-9, 8]) {
          const voice = tone("sawtooth", pitch(note), at, seconds)
          voice.detune.value = detuned
          voice.connect(low)
        }
      }
    },
    /** Noise that rises until it breaks off. */
    riser(to: AudioNode, at: number, seconds: number, volume: number) {
      const band = filter("bandpass", 400, 1.4)
      band.frequency.setValueAtTime(400, at)
      band.frequency.exponentialRampToValueAtTime(7000, at + seconds)
      const loudness = audio.createGain()
      loudness.gain.setValueAtTime(0.0001, at)
      loudness.gain.exponentialRampToValueAtTime(volume, at + seconds)
      loudness.gain.setValueAtTime(0, at + seconds + 0.01)
      hiss(at, seconds).connect(band).connect(loudness).connect(to)
    },
    /** Glass that breaks: a crash, and splinters that ring as they fall. */
    shatter(to: AudioNode, at: number, volume: number) {
      hiss(at, 0.7)
        .connect(filter("highpass", 2800))
        .connect(fading(at, volume, 0.6))
        .connect(to)
      for (let i = 0; i < 14; i += 1) {
        const late = Math.random() ** 2 * 0.5
        const ring = 0.06 + Math.random() * 0.3
        tone("sine", 2000 + Math.random() * 6500, at + late, ring)
          .connect(fading(at + late, volume * 0.22, ring))
          .connect(to)
      }
    },
    /** The rim of a glass, struck lightly. */
    ting(to: AudioNode, at: number, note: number, volume: number) {
      for (const above of [0, 12]) {
        tone("sine", pitch(note + above), at, 0.25)
          .connect(fading(at, volume, 0.22))
          .connect(to)
      }
    },
    boom(to: AudioNode, at: number, volume: number) {
      const body = tone("sine", 120, at, 0.9)
      body.frequency.exponentialRampToValueAtTime(30, at + 0.6)
      body.connect(fading(at, volume, 0.85)).connect(to)
    },
    /** What a hall answers to a clap, for a convolver. */
    hall(seconds: number) {
      const length = Math.floor(audio.sampleRate * seconds)
      const answer = audio.createBuffer(2, length, audio.sampleRate)
      for (const channel of [0, 1]) {
        const data = answer.getChannelData(channel)
        for (let i = 0; i < length; i += 1) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3
        }
      }
      return answer
    },
  }
}

export type Instruments = ReturnType<typeof createInstruments>
