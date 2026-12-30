import { type bandOf, type State } from "../sim/rules"
import { PARTS, type Part } from "../sim/score"
import type { Flood } from "./palette"
import { clamp } from "./shapes"

/** The colour of each instrument, and of all that shines when it plays. */
export const PART_COLORS: Readonly<Record<Part, number>> = {
  bassoon: 0xff9d5c,
  plucks: 0x9be36b,
  bows: 0x6fd3ff,
  drums: 0xff6f91,
  horns: 0xffd84d,
  cymbal: 0xf4f0ff,
}

type PerPart = Record<Part, number>

/** What there is to be seen of the orchestra. */
export type Playing = Readonly<{
  /** How much each is there: 0 when it is missing, 1 when it plays along. */
  share: Readonly<PerPart>
  /** How loud it was played just now, from 0 to 1. */
  energy: Readonly<PerPart>
  /** How many notes each has played. */
  count: Readonly<PerPart>
  /** How much of all of the orchestra is there, from 0 to 1. */
  fullness: number
  flood: Flood
}>

const NAMES = PARTS.map(({ name }) => name)
const none = (): PerPart => ({
  bassoon: 0,
  plucks: 0,
  bows: 0,
  drums: 0,
  horns: 0,
  cymbal: 0,
})

/** Follows who plays along. Light comes and goes a bit slower than sound. */
export const createPlaying = () => {
  const share = none()
  const energy = none()
  const count = none()
  let lastTime = 0
  let flood: Flood = { color: 0, share: 0 }
  const wasIn = new Set<Part>()
  return {
    sound(voice: State["notes"][number]["voice"], force: number) {
      const name = NAMES.find((each) => each === voice)
      if (!name) return
      energy[name] = Math.max(energy[name], force)
      count[name] += 1
    },
    update(band: ReturnType<typeof bandOf>, time: number): Playing {
      const passed = clamp(Math.abs(time - lastTime), 0, 6)
      lastTime = time
      let all = 0
      flood = { ...flood, share: flood.share * 0.968 ** passed }
      for (const name of NAMES) {
        const isIn = band.includes(name)
        if (isIn && !wasIn.has(name)) {
          flood = { color: PART_COLORS[name], share: 1 }
          wasIn.add(name)
        } else if (!isIn) wasIn.delete(name)
        // It goes out sooner than it comes.
        const to = isIn ? 1 : 0
        share[name] += (to - share[name]) * (1 - (isIn ? 0.965 : 0.9) ** passed)
        energy[name] *= 0.91 ** passed
        all += share[name] / NAMES.length
      }
      return { share, energy, count, fullness: all, flood }
    },
  }
}
