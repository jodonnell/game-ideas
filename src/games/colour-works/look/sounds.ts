import { playSound } from "@/src/session/sound"
import { makerOf } from "./inlets"
import { BEAT, createMusic, noteOf } from "./music"
import { OPENS_AFTER } from "./panorama"
import { isPainted, type Factory } from "../sim/factory"
import { PARTS } from "../sim/picture"
import { outcome, type State } from "../sim/rules"

const NOTE_STEPS = 6
/** A quick hand makes no more sounds than one in so many steps. */
const WORK_STEPS = 4
/** Where right and wrong paint take turns, not each of them grumbles. */
const MUD_STEPS = 120

const countOf = ({ things }: Factory, isBelt: boolean) =>
  things.filter((thing) => thing && (thing.kind === "belt") === isBelt).length

export const createSounds = () => {
  /** Notes to come, one after another. */
  const tune: number[] = []
  const playMusic = createMusic()
  let steps = 0
  /** The note of the blob that came in last, until it is played on the beat. */
  let ring: number | null = null
  let sinceNote = 0
  let sinceWork = 0
  let sinceMud = Infinity
  let sinceEnd = 0
  /** The parts whose colour a mixer has made before anything led there. */
  const made = new Set<number>()

  const playWork = ({ factory: old }: State, { factory, drag }: State) => {
    sinceWork += 1
    if (old.things === factory.things) return
    const belts = countOf(factory, true) - countOf(old, true)
    const machines = countOf(factory, false) - countOf(old, false)
    if (machines > 0) {
      playSound({ from: 180, to: 320, seconds: 0.12, volume: 0.16 })
    }
    if (machines > 0 || belts + machines === 0 || sinceWork < WORK_STEPS) return
    sinceWork = 0
    if (belts > 0) {
      const pitch = 420 + 14 * Math.min(30, drag?.path.length ?? 0)
      playSound({ from: pitch, to: pitch * 1.1, seconds: 0.05, volume: 0.07 })
    } else {
      playSound({ from: 300, to: 130, seconds: 0.09, volume: 0.1 })
    }
  }

  const playPaint = ({ factory: old }: State, { factory }: State) => {
    PARTS.forEach(({ amount }, part) => {
      if (!made.has(part) && makerOf(factory, part) >= 0) {
        made.add(part)
        tune.push(4, 7)
      }
      const { filled, wrong } = factory.parts[part]
      const before = old.parts[part]
      if (wrong && !before.wrong && sinceMud > MUD_STEPS) {
        sinceMud = 0
        playSound({
          from: 150,
          to: 60,
          seconds: 0.25,
          wave: "sawtooth",
          volume: 0.07,
        })
      } else if (isPainted(factory, part) && !isPainted(old, part)) {
        tune.push(...[0, 2, 4, 5, 7].map((step) => step + 5))
      } else if (filled > before.filled) {
        ring = noteOf(Math.floor((10 * filled) / amount) + 2)
      }
    })
  }

  return (before: State, now: State) => {
    playWork(before, now)
    playPaint(before, now)
    steps += 1
    sinceMud += 1
    const painted = PARTS.filter((_, part) => isPainted(now.factory, part))
    playMusic(
      painted.map(({ id }) => id),
      steps,
    )
    if (ring !== null && steps % (BEAT / 2) === 0) {
      playSound({
        from: ring,
        to: ring,
        seconds: 0.25,
        wave: "sine",
        volume: 0.045,
      })
      ring = null
    }
    if (outcome(now) && !outcome(before)) {
      tune.push(5, 7, 9, 10, 12, 14, 15, 17, 19, 20)
    }
    // One more, up and down again, as the picture opens.
    if (outcome(now)) sinceEnd += 1
    if (sinceEnd === OPENS_AFTER) {
      tune.push(0, 2, 4, 5, 7, 9, 10, 12, 14, 12, 10, 9, 7, 5)
    }
    sinceNote += 1
    if (sinceNote < NOTE_STEPS || tune.length === 0) return
    sinceNote = 0
    const pitch = noteOf(tune.shift() ?? 0)
    playSound({ from: pitch, to: pitch, seconds: 0.5, volume: 0.14 })
  }
}
