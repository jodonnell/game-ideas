import { Graphics } from "pixi.js"

/** Strokes of a brush all over a canvas, so that no colour on it is flat. */
export const drawStrokes = (width: number, height: number, count: number) => {
  const strokes = new Graphics()
  for (let i = 0; i < count; i += 1) {
    // These two steps never fall into rows.
    const x = ((i * 0.7549) % 1) * (width + 120) - 80
    const y = ((i * 0.5698) % 1) * height
    const length = 50 + ((i * 31) % 90)
    strokes
      .moveTo(x, y)
      .quadraticCurveTo(x + length / 2, y - 7, x + length, y + 2)
      .stroke({
        width: 2 + (i % 4),
        color: i % 2 === 0 ? 0xffffff : 0x000000,
        alpha: 0.05,
        cap: "round",
      })
  }
  return strokes
}
