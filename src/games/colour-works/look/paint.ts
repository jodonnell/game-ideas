import { Color } from "pixi.js"
import type { Colour } from "../sim/colour"

/** What each paint looks like, and what two or all three of them make. */
const LOOKS = {
  red: "#ea2f3a",
  yellow: "#ffd21c",
  blue: "#1b74f0",
  orange: "#ff8419",
  green: "#22ab45",
  purple: "#8b3cc9",
  brown: "#7c4727",
} as const

type Share = readonly [look: string, share: number]

/** The colour between some others, by how much there is of each. */
const between = (shares: readonly Share[]): number => {
  const sum = [0, 0, 0]
  for (const [look, share] of shares) {
    const [red, green, blue] = new Color(look).toRgbArray()
    sum[0] += red * share
    sum[1] += green * share
    sum[2] += blue * share
  }
  return new Color(sum).toNumber()
}

/**
 * What a mix looks like. As much of it as has all three paints in equal parts is
 * brown, as much of the rest as has two of them is their mix, and what is left is
 * the paint there is most of.
 */
const mixPaint = ({ red, yellow, blue }: Colour): number => {
  const all = Math.min(red, yellow, blue)
  const [r, y, b] = [red - all, yellow - all, blue - all]
  const orange = Math.min(r, y)
  const green = Math.min(y, b)
  const purple = Math.min(r, b)
  return between([
    [LOOKS.brown, 3 * all],
    [LOOKS.orange, 2 * orange],
    [LOOKS.green, 2 * green],
    [LOOKS.purple, 2 * purple],
    [LOOKS.red, r - orange - purple],
    [LOOKS.yellow, y - orange - green],
    [LOOKS.blue, b - green - purple],
  ])
}

const known = new WeakMap<Colour, number>()

export const paintOf = (colour: Colour): number => {
  const paint = known.get(colour) ?? mixPaint(colour)
  known.set(colour, paint)
  return paint
}

/** A colour on the way from one to another. */
export const fade = (from: number, to: number, share: number): number => {
  const a = new Color(from).toRgbArray()
  const b = new Color(to).toRgbArray()
  return new Color(a.map((each, i) => each + (b[i] - each) * share)).toNumber()
}
