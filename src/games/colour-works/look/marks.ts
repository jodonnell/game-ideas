import { GraphicsContext } from "pixi.js"
import type { Colour } from "../sim/colour"

/*
 * Each paint has a stroke of its own, for those who don't see colours well: red
 * goes down, yellow across, and blue around. A mix has those of all that is in it.
 * How much of each there is, it doesn't say.
 */

const isLight = ({ yellow }: Colour) => yellow > 0.7
const DARK_ON_LIGHT = { color: 0x000000, alpha: 0.34 }
const LIGHT_ON_DARK = { color: 0xffffff, alpha: 0.5 }
/** The middle of a mark, a little off that of its blob, away from the shine. */
const [X, Y] = [0.8, 1.2]
const REACH = 4.4

const draw = (colour: Colour): GraphicsContext => {
  const { red, yellow, blue } = colour
  const mark = new GraphicsContext()
  if (red > 0) mark.moveTo(X, Y - REACH).lineTo(X, Y + REACH)
  if (yellow > 0) mark.moveTo(X - REACH, Y).lineTo(X + REACH, Y)
  if (blue > 0) mark.moveTo(X + REACH, Y).arc(X, Y, REACH, 0, 2 * Math.PI)
  const look = isLight(colour) ? DARK_ON_LIGHT : LIGHT_ON_DARK
  return mark
    .stroke({ width: 1.9, ...look, cap: "round" })
    .ellipse(-3.4, -4.9, 2.7, 1.6)
    .fill({ color: 0xffffff, alpha: 0.75 })
}

const marks = new Map<string, GraphicsContext>()

export const markOf = (colour: Colour): GraphicsContext => {
  const { red, yellow, blue } = colour
  const key = [red > 0, yellow > 0, blue > 0, isLight(colour)].join()
  const mark = marks.get(key) ?? draw(colour)
  marks.set(key, mark)
  return mark
}
