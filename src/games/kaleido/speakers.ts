import { createMusic } from "./music"

let shared: {
  audio: AudioContext
  music: ReturnType<typeof createMusic>
} | null = null

/** The music, once the browser allows it: that is when a key was pressed. */
export const theMusic = () => {
  if (!shared) {
    if (!navigator.userActivation?.hasBeenActive) return null
    const audio = new AudioContext()
    shared = { audio, music: createMusic(audio, audio.destination) }
  }
  if (shared.audio.state === "suspended") void shared.audio.resume()
  return shared.music
}
