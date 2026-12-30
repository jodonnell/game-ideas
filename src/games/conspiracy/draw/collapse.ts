import { Container, FillGradient, Graphics } from "pixi.js"
import { mixColors, type paletteAt } from "./palette"
import { GROUND } from "./place"
import { mix, ramp, scatter } from "./shapes"

/** For how many beats a piece of the roof falls */
const FALLS = 2.6
const STONES = 5

/**
 * The hall comes down around the king: with each of his stones that comes back to
 * him, a piece of the roof falls, and the day looks in where it was.
 */
export const createCollapse = (blows: number) => {
  const container = new Container()
  const holes = Array.from({ length: blows }, (_, k) => {
    // Near and far from the last one, so that they are all over the hall
    const x = 90 + ((k * 7) % blows) * (1240 / blows) + 40 * scatter(k, 1)
    // It all comes from the same side, as the sun does.
    const lean = -210 - 40 * scatter(k, 2)
    const wide = 34 + 34 * scatter(k, 3)
    const beam = new Graphics()
      .poly([
        x - wide,
        -100,
        x + wide,
        -100,
        x + lean + 1.3 * wide,
        GROUND,
        x + lean - 0.6 * wide,
        GROUND,
      ])
      .poly([
        x + 1.4 * wide,
        -100,
        x + 1.7 * wide,
        -100,
        x + lean + 2.1 * wide,
        GROUND,
        x + lean + 1.6 * wide,
        GROUND,
      ])
      .fill(
        new FillGradient({
          type: "linear",
          start: { x: 0, y: 0 },
          end: { x: 0, y: 1 },
          colorStops: [
            { offset: 0, color: "rgba(255,240,200,0.85)" },
            { offset: 0.7, color: "rgba(255,226,170,0.3)" },
            { offset: 1, color: "rgba(255,226,170,0)" },
          ],
        }),
      )
    beam.blendMode = "add"
    const stones = Array.from({ length: STONES }, (__, i) => {
      const long = 20 + 34 * scatter(k, i + 10)
      const stone = new Graphics()
        .poly([-long, -4, -long * 0.3, -long * 0.8, long, -8, long * 0.4, long])
        .fill(0xffffff)
      container.addChild(stone)
      return {
        stone,
        x: x + 230 * (scatter(k, i + 20) - 0.5),
        late: 0.5 * scatter(k, i + 30),
        spin: 5 * (scatter(k, i + 40) - 0.5),
      }
    })
    container.addChildAt(beam, 0)
    return { beam, stones }
  })
  return {
    container,
    draw(
      beat: number,
      palette: ReturnType<typeof paletteAt>,
      /** The beat of each blow, or null */
      struck: readonly (number | null)[],
      escape: number,
    ) {
      const color = mixColors(palette.far, palette.near, 0.5)
      holes.forEach(({ beam, stones }, k) => {
        const at = struck[k]
        const isOpen = at !== null && beat >= at
        beam.visible = isOpen
        for (const { stone } of stones) stone.visible = false
        if (!isOpen) return
        beam.alpha =
          (0.25 + 0.05 * Math.sin(beat * 0.8 + k)) *
          ramp(beat, at, at + 0.8) *
          (1 - escape)
        for (const { stone, x, late, spin } of stones) {
          const age = beat - at - late
          if (age < 0 || age > FALLS) continue
          stone.visible = true
          stone.position.set(x - 60 * age, mix(-60, 90, age) + 95 * age ** 2)
          stone.rotation = spin * age
          stone.tint = color
        }
      })
    },
  }
}
