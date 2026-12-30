type Sound = Readonly<{
  /** Its pitch as it begins and as it ends, in hertz. */
  from: number
  to: number
  seconds: number
  wave?: OscillatorType
  /** From 0 to 1. */
  volume?: number
  /** How long it takes to get that loud, in seconds. */
  swell?: number
}>

let audio: AudioContext | null = null

/**
 * Gets the loudspeaker ready. That can take a quarter of a second, in which
 * nothing moves, so it is done before a game begins.
 */
export const openSound = (): AudioContext => (audio ??= new AudioContext())

/** Plays a made-up sound, so that a game needs no recordings to be tried out. */
export const playSound = ({
  from,
  to,
  seconds,
  wave = "triangle",
  volume = 0.2,
  swell = 0,
}: Sound): void => {
  const audio = openSound()
  // A browser keeps it silent until the player has pressed something.
  if (audio.state === "suspended") void audio.resume()
  const start = audio.currentTime
  const end = start + seconds
  const tone = audio.createOscillator()
  const loudness = audio.createGain()
  tone.type = wave
  tone.frequency.setValueAtTime(from, start)
  tone.frequency.exponentialRampToValueAtTime(to, end)
  loudness.gain.setValueAtTime(swell > 0 ? 0 : volume, start)
  loudness.gain.linearRampToValueAtTime(volume, start + swell)
  loudness.gain.exponentialRampToValueAtTime(0.001, end)
  tone.connect(loudness).connect(audio.destination)
  tone.start(start)
  tone.stop(end)
}
