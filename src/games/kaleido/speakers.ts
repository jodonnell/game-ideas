import { createMusic } from "./music"

let shared: {
  audio: AudioContext
  music: ReturnType<typeof createMusic>
} | null = null

/**
 * The music, or null while it can't be heard: the browser allows it once a key was
 * pressed. Notes played before that would all be heard at once afterwards.
 */
export const theMusic = () => {
  if (!shared) {
    if (!navigator.userActivation?.hasBeenActive) return null
    const audio = new AudioContext()
    shared = { audio, music: createMusic(audio, audio.destination) }
    // The game stands still in a hidden tab, and so does its music.
    document.addEventListener("visibilitychange", () => {
      void (document.hidden ? audio.suspend() : audio.resume())
    })
  }
  if (shared.audio.state === "running") return shared.music
  if (!document.hidden) void shared.audio.resume()
  return null
}
