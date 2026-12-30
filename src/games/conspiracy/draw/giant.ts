import { Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import { DARK, OUTLINE } from "./obstacle"
import { mixColors, type paletteAt } from "./palette"
import { DANGER } from "./place"

/** The colours of whoever is large enough to have such a hand. */
export const giantSkin = (palette: ReturnType<typeof paletteAt>) => ({
  skin: mixColors(palette.middle, palette.rim, 0.42),
  shade: mixColors(palette.middle, palette.rim, 0.26),
})

/** A hand as large as a house, that takes things with two fingers. */
export const createGiantHand = () => {
  const hand = new Graphics()

  /** The hand, with what it holds at 0, 0. */
  const draw = (
    skin: number,
    shade: number,
    /** How far apart thumb and finger are. */
    gap: number,
    /** How far the finger is out, for a flick. */
    flick: number,
  ) => {
    hand.clear()
    const finger = (
      points: readonly Vector[],
      width: number,
      color: number,
    ) => {
      for (const [extra, each] of [
        [2 * OUTLINE, DARK],
        [0, color],
      ]) {
        points.forEach(({ x, y }, i) =>
          i === 0 ? hand.moveTo(x, y) : hand.lineTo(x, y),
        )
        hand.stroke({
          width: width + extra,
          color: each,
          cap: "round",
          join: "round",
        })
      }
    }
    const nail = (tip: Vector, side: number) =>
      hand
        .poly([
          tip.x - 24 * side,
          tip.y + 8,
          tip.x + 16 * side,
          tip.y + 58,
          tip.x + 24 * side,
          tip.y + 4,
        ])
        .fill(DANGER)
        .stroke({ width: 5, color: DARK, join: "round" })
    // Fingers that aren't needed are held up, as with a cup of tea.
    finger(
      [
        { x: 160, y: -250 },
        { x: 236, y: -190 },
        { x: 262, y: -258 },
      ],
      52,
      shade,
    )
    finger(
      [
        { x: 130, y: -240 },
        { x: 196, y: -146 },
        { x: 236, y: -200 },
      ],
      56,
      shade,
    )
    // An arm and the back of the hand
    finger(
      [
        { x: 60, y: -300 },
        { x: 150, y: -900 },
      ],
      190,
      shade,
    )
    hand
      .ellipse(74, -262, 134, 104)
      .fill(skin)
      .stroke({ width: 2 * OUTLINE, color: DARK, alignment: 0 })
    const swing = 150 * flick
    const tip = { x: 30 + gap + swing, y: -34 - 60 * flick }
    nail(tip, -1)
    finger(
      [{ x: 118, y: -214 }, { x: 122 + gap + 0.6 * swing, y: -110 }, tip],
      58,
      skin,
    )
    const thumb = { x: -30 - gap, y: -32 }
    nail(thumb, 1)
    finger(
      [{ x: -20, y: -230 }, { x: -92 - gap * 0.6, y: -120 }, thumb],
      62,
      skin,
    )
    // Hair on its knuckles
    for (let i = 0; i < 6; i += 1) {
      const x = 14 + i * 24
      hand.moveTo(x, -214 + Math.abs(i - 2.5) * 5).lineTo(x + 8, -186)
    }
    hand.stroke({ width: 5, color: DARK, cap: "round" })
  }

  return { graphics: hand, draw }
}
