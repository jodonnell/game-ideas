import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { mixerBody, pool } from "./machines"
import { paintOf } from "./paint"
import { OPENS_AFTER } from "./panorama"
import type { Colour } from "../sim/colour"
import type { Moment } from "./moment"
import { createWords } from "./words"

/** It can be done with no more mixers than that at once: a belt can store paint. */
const FEWEST = 1
const APART = 50
/** Steps after the end: before that, it would hide the factory's last moments. */
const COMES_AFTER = OPENS_AFTER + 75

const dareFor = (count: number): string => {
  if (count <= FEWEST) return "Nobody can do it with fewer"
  // It sounds impossible, so it had better be said that it isn't.
  if (count === FEWEST + 1) return "It can be done with just one!"
  return `Can you do it with ${count - 1}?`
}

const drawBoard = (width: number) =>
  new Graphics()
    .roundRect(-width / 2, -72, width, 152, 16)
    .fill({ color: 0x000000, alpha: 0.25 })
    .roundRect(-width / 2, -78, width, 152, 16)
    .fill(0x8a6a2c)
    .roundRect(-width / 2 + 5, -73, width - 10, 142, 12)
    .fill(0xfbf6e9)

const createMixer = (colour: number) => {
  const mixer = new Container()
  const paint = new Graphics(pool)
  paint.tint = colour
  mixer.addChild(new Graphics(mixerBody), paint)
  mixer.scale.set(0.84)
  return mixer
}

/** At the end: how many mixers it took, and whether it can be done with fewer. */
export const createSign = () => {
  const sign = new Container()
  sign.position.set(FIELD.width / 2, 392)
  sign.visible = false
  let mixers: readonly Container[] = []
  const write = (mixes: readonly Colour[]) => {
    const count = mixes.length
    const isBest = count <= FEWEST
    const used = createWords(
      isBest ? "with a single mixer!" : `with ${count} mixers at once`,
      22,
    )
    const dare = createWords(dareFor(count), 30)
    used.tint = 0x6b5836
    dare.tint = 0x33343a
    used.y = 8
    dare.y = 42
    mixers = mixes.map((mix) => createMixer(paintOf(mix)))
    mixers.forEach((mixer, i) => {
      mixer.position.set((i - (count - 1) / 2) * APART, -36)
    })
    sign.addChild(
      drawBoard(Math.max(460, count * APART + 50)),
      ...mixers,
      used,
      dare,
    )
  }
  return {
    sign,
    draw(mixes: readonly Colour[], { sinceEnd, seconds }: Moment) {
      const count = mixes.length
      const age = (sinceEnd ?? 0) - COMES_AFTER
      sign.visible = age > 0
      if (age <= 0) return
      if (mixers.length === 0) write(mixes)
      const share = Math.min(1, age / 24)
      sign.scale.set(share + Math.sin(share * Math.PI) * 0.18)
      // The last one could be left out.
      const last = mixers[count - 1]
      if (count > FEWEST) last.alpha = 0.55 + 0.45 * Math.cos(seconds * 3)
      mixers.forEach((mixer, i) => {
        const hop = Math.max(0, Math.sin(seconds * 2.2 - i * 0.45) - 0.8) * 5
        mixer.y = -36 - hop * 6
      })
    },
  }
}
