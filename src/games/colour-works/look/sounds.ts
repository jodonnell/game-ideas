import { playSound } from "@/src/session/sound"
import { makerOf } from "./inlets"
import { OPENS_AFTER } from "./panorama"
import { isPainted, type Factory } from "../sim/factory"
import { PARTS } from "../sim/picture"
import { outcome, type State } from "../sim/rules"

/** Five notes that go well together in any order, and their octaves. */
const SCALE = [0, 2, 4, 7, 9]
const noteOf = (step: number) =>
  220 *
  2 **
    ((SCALE[step % SCALE.length] + 12 * Math.floor(step / SCALE.length)) / 12)

const NOTE_STEPS = 6

const countOf = ({ things }: Factory, isBelt: boolean) =>
  things.filter((thing) => thing && (thing.kind === "belt") === isBelt).length

export const createSounds = () => {
  /** Notes to come, one after another. */
  const tune: number[] = []
  let sinceNote = 0
  let sinceEnd = 0
  /** The parts whose colour a mixer has made before anything led there. */
  const made = new Set<number>()

  const playWork = ({ factory: old }: State, { factory, drag }: State) => {
    if (old.things === factory.things) return
    const belts = countOf(factory, true) - countOf(old, true)
    const machines = countOf(factory, false) - countOf(old, false)
    if (machines > 0) {
      playSound({ from: 180, to: 320, seconds: 0.12, volume: 0.16 })
    } else if (belts > 0) {
      const pitch = 420 + 14 * Math.min(30, drag?.path.length ?? 0)
      playSound({ from: pitch, to: pitch * 1.1, seconds: 0.05, volume: 0.07 })
    } else if (belts < 0 || machines < 0) {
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
      if (wrong && !before.wrong) {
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
        const pitch = noteOf(Math.floor((10 * filled) / amount) + 2)
        playSound({
          from: pitch,
          to: pitch,
          seconds: 0.18,
          wave: "sine",
          volume: 0.06,
        })
      }
    })
  }

  return (before: State, now: State) => {
    playWork(before, now)
    playPaint(before, now)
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
