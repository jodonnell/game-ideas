import { createInstruments, type Instruments } from "./instruments"
import {
  PER_BEAT,
  perStage,
  playArrival,
  playGraze,
  playMoment,
  playRecord,
  type Desk,
} from "./score"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import type { Shape } from "./sim/shapes"
import { beatAt, stageAt, stageStart } from "./sim/stages"

/** How far ahead notes are handed to the audio clock, which plays them exactly. */
const AHEAD_SECONDS = 0.12
const SELVES = 3
/** By then nothing of a run is heard any more. */
const GONE_MS = 1500

/** All that one run is heard through, so that its end can shut it at once. */
const createRunSound = (
  audio: BaseAudioContext,
  out: AudioNode,
  hall: AudioNode,
) => {
  const muffle = audio.createBiquadFilter()
  muffle.type = "lowpass"
  muffle.frequency.value = 20000
  const all = audio.createGain()
  all.connect(muffle).connect(out)
  const pumped = audio.createGain()
  pumped.connect(all)
  pumped.connect(hall)
  // The voices echo after three sixteenths, from side to side.
  const echo = audio.createDelay(1)
  const again = audio.createGain()
  again.gain.value = 0.36
  const heard = audio.createGain()
  heard.gain.value = 0.32
  echo.connect(again).connect(echo)
  echo.connect(heard).connect(all)
  const pans = Array.from({ length: SELVES }, () => {
    const pan = audio.createStereoPanner()
    pan.connect(all)
    pan.connect(hall)
    pan.connect(echo)
    return pan
  })
  const desk: Desk = {
    drums: all,
    pumped,
    duck(at) {
      pumped.gain.setValueAtTime(0.25, at)
      pumped.gain.linearRampToValueAtTime(1, at + 0.22)
    },
    voices: pans,
  }
  /** Without this, the sound of every run would go on being worked out. */
  const close = () => {
    for (const node of [all, pumped, echo, again, heard, muffle, ...pans]) {
      node.disconnect()
    }
  }
  return { desk, pans, all, muffle, echo, close }
}

export const createMusic = (audio: BaseAudioContext, to: AudioNode) => {
  const play: Instruments = createInstruments(audio)
  const out = audio.createDynamicsCompressor()
  out.threshold.value = -12
  out.knee.value = 6
  out.ratio.value = 12
  out.attack.value = 0.002
  out.release.value = 0.12
  // It makes all louder than it was, so there is room to be left.
  const level = audio.createGain()
  level.gain.value = 0.9
  out.connect(level).connect(to)
  const hall = audio.createConvolver()
  hall.buffer = play.hall(1.6)
  const wet = audio.createGain()
  wet.gain.value = 0.22
  hall.connect(wet).connect(out)

  let sound = createRunSound(audio, out, hall)
  let run = -1
  /** The audio time at which the run began. */
  let began = 0
  let next = { stage: 0, sixteenth: 0 }
  let arrivedUpTo = 0
  /** How many near misses there were in this run. */
  let grazes = 0

  const stepOf = ({ stage, sixteenth }: typeof next) =>
    stageStart(stage) + (sixteenth / PER_BEAT) * stageAt(stage).beatSteps

  return {
    begin() {
      run += 1
      // The first run has the one from above.
      if (run > 0) sound = createRunSound(audio, out, hall)
      began = audio.currentTime + 0.02
      next = { stage: 0, sixteenth: 0 }
      arrivedUpTo = 0
      grazes = 0
    },
    /** Plays on to a step. `ways` are how far right each self is, from -1 to 1. */
    goOn(lasted: number, shapes: readonly Shape[], ways: readonly number[]) {
      const now = audio.currentTime
      // Steps come in frames, a little early or late. The beat is as even as time.
      const seems = now - lasted / STEPS_PER_SECOND
      const off = seems - began
      began += Math.abs(off) > 0.08 ? off : off * 0.03
      ways.forEach((way, i) => {
        sound.pans[i].pan.setTargetAtTime(way * 0.7, now, 0.03)
      })

      const timeOf = (step: number) => began + step / STEPS_PER_SECOND
      const until = now + AHEAD_SECONDS
      while (timeOf(stepOf(next)) < until) {
        const at = timeOf(stepOf(next))
        const length =
          stageAt(next.stage).beatSteps / PER_BEAT / STEPS_PER_SECOND
        sound.echo.delayTime.setTargetAtTime(length * 3, now, 0.05)
        // What is long gone, after a stall, is left out.
        if (at > now - 0.05) {
          const moment = { ...next, at: Math.max(at, now), length, run }
          playMoment(play, sound.desk, moment)
        }
        next =
          next.sixteenth + 1 < perStage(next.stage)
            ? { ...next, sixteenth: next.sixteenth + 1 }
            : { stage: next.stage + 1, sixteenth: 0 }
      }

      const upTo = (until - began) * STEPS_PER_SECOND
      const rows = new Map<number, number>()
      for (const { arrives, stones } of shapes) {
        if (arrives <= arrivedUpTo || arrives > upTo) continue
        rows.set(arrives, (rows.get(arrives) ?? 0) + stones)
      }
      for (const [arrives, stones] of rows) {
        const { stage, beat } = beatAt(arrives)
        const at = Math.max(now, timeOf(arrives))
        const sixteenth = Math.round(beat * PER_BEAT)
        const moment = { stage, sixteenth, at, length: 0, run }
        playArrival(play, sound.desk.voices[0], moment, stones)
      }
      arrivedUpTo = Math.max(arrivedUpTo, upTo)
    },
    /** A stone has only just missed. */
    graze() {
      const moment = { ...next, at: audio.currentTime, length: 0, run }
      playGraze(play, sound.all, moment, grazes)
      grazes += 1
    },
    /** The best is beaten. */
    beat() {
      const moment = { ...next, at: audio.currentTime, length: 0, run }
      playRecord(play, sound.all, moment)
    },
    crack() {
      play.shatter(sound.all, audio.currentTime, 0.3)
    },
    /** The run is over: the music sinks away under what broke. */
    end() {
      const now = audio.currentTime
      const { muffle, all } = sound
      muffle.frequency.cancelScheduledValues(now)
      muffle.frequency.setValueAtTime(6000, now)
      muffle.frequency.exponentialRampToValueAtTime(120, now + 0.35)
      all.gain.setTargetAtTime(0, now + 0.05, 0.12)
      setTimeout(sound.close, GONE_MS)
      play.boom(out, now, 0.7)
      play.shatter(out, now, 0.28)
    },
    stop() {
      sound.all.gain.setTargetAtTime(0, audio.currentTime, 0.02)
      setTimeout(sound.close, GONE_MS)
    },
  }
}
