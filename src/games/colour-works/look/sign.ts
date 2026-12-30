import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { mixerBody, pool } from "./machines"
import type { Moment } from "./moment"
import { createWords } from "./words"

/** It can be done with no more mixers than that at once: a belt can store paint. */
const FEWEST = 1
const APART = 50
/** Steps after the end, when the time has been read. */
const COMES_AFTER = 70

const drawBoard = (width: number) =>
  new Graphics()
    .roundRect(-width / 2, -72, width, 152, 16)
    .fill({ color: 0x000000, alpha: 0.25 })
    .roundRect(-width / 2, -78, width, 152, 16)
    .fill(0x8a6a2c)
    .roundRect(-width / 2 + 5, -73, width - 10, 142, 12)
    .fill(0xfbf6e9)

/** In the colours of the parts after the sky, which is painted without one. */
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
  const write = (count: number, paints: readonly number[]) => {
    const isBest = count <= FEWEST
    const used = createWords(
      isBest ? "with a single mixer!" : `with ${count} mixers at once`,
      22,
    )
    const dare = createWords(
      isBest
        ? "Nobody can do it with fewer"
        : `Can you do it with ${count - 1}?`,
      30,
    )
    used.tint = 0x6b5836
    dare.tint = 0x33343a
    used.y = 8
    dare.y = 42
    mixers = Array.from({ length: count }, (_, i) =>
      createMixer(paints[1 + (i % (paints.length - 1))]),
    )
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
    draw(count: number, { sinceEnd, paints, seconds }: Moment) {
      const age = (sinceEnd ?? 0) - COMES_AFTER
      sign.visible = age > 0
      if (age <= 0) return
      if (mixers.length === 0) write(count, paints)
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
