import { Container, Graphics, Text } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import { CELL } from "../sim/ground"
import { ease, type Moment } from "./moment"
import type { State } from "../sim/rules"

type Hint = Readonly<{
  words: string
  /** Where the words stand, in cells. */
  at: Vector
  /** Lines to lay, in cells from corner to corner. */
  lines: readonly (readonly Vector[])[]
  /** Where to click. */
  click?: Vector
  isDue: (state: State) => boolean
}>

const cell = (column: number, row: number): Vector => ({
  x: (column + 0.5) * CELL,
  y: (row + 0.5) * CELL,
})

const hasMixer = ({ factory }: State) =>
  factory.things.some((thing) => thing?.kind === "mixer")

const HINTS: readonly Hint[] = [
  {
    words: "Drag blue from the lake to the sky",
    at: { x: 12.5 * CELL, y: 2.7 * CELL },
    lines: [[cell(4, 1), cell(19.6, 1)]],
    isDue: ({ factory }) => factory.parts[0].filled === 0,
  },
  {
    words:
      "Click for a mixer. Lead blue and\nyellow in, and green to the leaves",
    at: { x: 16.3 * CELL, y: 5.6 * CELL },
    lines: [
      [cell(5, 2), cell(12, 2), cell(12, 3.4)],
      [cell(6, 7), cell(12, 7), cell(12, 4.6)],
      [cell(12.6, 4), cell(19.6, 4)],
    ],
    click: cell(12, 4),
    isDue: (state) =>
      state.factory.parts.every(
        ({ filled }, part) => part === 0 || filled === 0,
      ) && !hasMixer(state),
  },
]

const DASH = 16

/** Every place at which a line has a dash, and the way it goes there. */
const dashesOf = (line: readonly Vector[]) =>
  line.slice(1).flatMap((end, i) => {
    const start = line[i]
    const far = Math.hypot(end.x - start.x, end.y - start.y)
    return Array.from({ length: Math.floor(far / DASH) }, (_, dash) => ({
      x: start.x + ((end.x - start.x) * dash * DASH) / far,
      y: start.y + ((end.y - start.y) * dash * DASH) / far,
    }))
  })

const drawHint = ({ words, at, lines, click }: Hint) => {
  const hint = new Container()
  const dots = lines.flatMap((line) =>
    dashesOf(line).map((place, i) => {
      const dot = new Graphics().circle(0, 0, 4).fill(0xffffff)
      dot.position.copyFrom(place)
      hint.addChild(dot)
      return { dot, i }
    }),
  )
  if (click) {
    const ring = new Graphics()
      .circle(0, 0, 17)
      .stroke({ width: 4, color: 0xffffff })
    ring.position.copyFrom(click)
    hint.addChild(ring)
  }
  // The page's own font may still be on its way.
  void document.fonts.load('20px "Open Sans"').then(() => {
    if (hint.destroyed) return
    const text = new Text({
      text: words,
      style: {
        fontFamily: "Open Sans, sans-serif",
        fontSize: 20,
        fill: "white",
        align: "center",
      },
      anchor: 0.5,
      resolution: 2,
    })
    text.position.copyFrom(at)
    hint.addChild(text)
  })
  hint.alpha = 0
  return {
    hint,
    /** A wave runs along the line, the way it is to be laid. */
    draw(isDue: boolean, moment: Moment) {
      hint.alpha = ease(hint.alpha, isDue ? 1 : 0, 0.06, moment)
      hint.visible = hint.alpha > 0.02
      for (const { dot, i } of dots) {
        const wave = (moment.seconds * 1.2 + 9 - (i % 24) / 24) % 1
        dot.scale.set(0.55 + 0.75 * Math.max(0, 1 - wave * 4))
      }
    },
  }
}

/** What to do first, until it is done. */
export const createHints = () => {
  const hints = new Container()
  const all = HINTS.map((hint) => ({ ...hint, ...drawHint(hint) }))
  hints.addChild(...all.map(({ hint }) => hint))
  return {
    hints,
    draw(state: State, moment: Moment) {
      const due = all.find(({ isDue }) => isDue(state))
      for (const each of all) each.draw(each === due, moment)
    },
  }
}
