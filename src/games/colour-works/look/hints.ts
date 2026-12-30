import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import { feedsOf, type Factory } from "../sim/factory"
import { BLUE, YELLOW, type Colour } from "../sim/colour"
import {
  CELL,
  centreOf,
  COLUMNS,
  inletOf,
  neighbour,
  type Side,
} from "../sim/ground"
import type { State } from "../sim/rules"
import { ease, type Moment } from "./moment"
import { createPool } from "./pool"
import { createWords } from "./words"

type Line = readonly Vector[]
type Hint = Readonly<{
  words: string
  /** Lines to lay, from corner to corner. */
  lines: readonly Line[]
  /** Where to click. */
  click?: Vector
}>

const place = (column: number, row: number): Vector => ({
  x: (column + 0.5) * CELL,
  y: (row + 0.5) * CELL,
})
const FIRST_MIXER = place(12, 4)
const BLUE_SHORE = place(5, 2)
const YELLOW_SHORE = place(6, 7)

/** To the inlet of a part, along its row. */
const toInlet = (part: number, { x, y }: Vector): Line => {
  const inlet = centreOf(inletOf(part))
  const end = { x: inlet.x - CELL * 0.4, y: inlet.y }
  return y === inlet.y ? [{ x, y }, end] : [{ x, y }, { x, y: inlet.y }, end]
}

/** The paint that a line of belts brings into a cell from a pump. */
const paintInto = (
  things: Factory["things"],
  start: number,
  into: Side,
): Colour | null => {
  let cell = neighbour(start, into)
  for (let far = 0; far < things.length && cell !== null; far += 1) {
    const thing = things[cell]
    if (thing?.kind !== "belt") return thing?.colour ?? null
    const [feed] = feedsOf(things, cell)
    cell = feed ? neighbour(cell, feed) : null
  }
  return null
}

/** What to do next, for a player who has never mixed anything. */
const hintFor = ({ factory, drag }: State): Hint | null => {
  const { things, parts } = factory
  const isFed = (part: number) => feedsOf(things, inletOf(part)).length > 0
  // They would be in the way of a line that is being laid.
  if (drag) return null
  // Who has got this far needs no more of them.
  if (parts.some(({ filled }, part) => part > 0 && filled > 0)) return null
  const mixer = things.findLastIndex((thing) => thing?.kind === "mixer")
  const hasSky = paintInto(things, inletOf(0), "left") === BLUE
  if (mixer < 0 && !hasSky && parts[0].filled === 0) {
    return {
      words: "Drag from the blue lake to the sky",
      lines: [toInlet(0, place(4, 1))],
    }
  }
  if (mixer < 0) {
    return {
      words: "The leaves want green. Click here for a mixer",
      lines: [],
      click: FIRST_MIXER,
    }
  }
  const middle = centreOf(mixer)
  const isMixing = things.some(
    (thing) => thing?.kind === "mixer" && thing.colour,
  )
  if (!isMixing && feedsOf(things, mixer).length < 2) {
    const paints = feedsOf(things, mixer).map((side) =>
      paintInto(things, mixer, side),
    )
    const shores = [
      ...(paints.includes(BLUE) ? [] : [BLUE_SHORE]),
      ...(paints.includes(YELLOW) ? [] : [YELLOW_SHORE]),
    ]
    return {
      words:
        shores.length === 2
          ? "Drag blue into it, and yellow"
          : shores[0] === YELLOW_SHORE
            ? "Now yellow"
            : "Now blue",
      lines: shores.map((shore) => [
        shore,
        { x: middle.x, y: shore.y },
        middle,
      ]),
    }
  }
  return !isFed(1) && isMixing
    ? {
        words: "Now drag from the mixer to the leaves",
        lines: [toInlet(1, middle)],
      }
    : null
}

/** Rows for the words, the nearest to what they are about first. */
const ROWS_FOR_WORDS = [3, 5.5, 9, 11, 14.5]
/** Where words hide nothing that was built, and no line or place to click. */
const placeForWords = (things: Factory["things"], hint: Hint): Vector => {
  const columns = [8, 9, 10, 11, 12, 13, 14, 15, 16]
  const [left, right] = [place(8, 0).x, place(16, 0).x]
  const isCrossed = (top: number, bottom: number) =>
    [...hint.lines, ...(hint.click ? [[hint.click, hint.click]] : [])].some(
      (line) =>
        line.slice(1).some((end, i) => {
          const [xs, ys] = [
            [line[i].x, end.x],
            [line[i].y, end.y],
          ]
          return (
            Math.max(...xs) > left &&
            Math.min(...xs) < right &&
            Math.max(...ys) > top &&
            Math.min(...ys) < bottom
          )
        }),
    )
  const isClear = (row: number) => {
    const { y } = place(0, row)
    return (
      !isCrossed(y - CELL * 1.2, y + CELL * 1.2) &&
      [Math.floor(row), Math.ceil(row)].every((each) =>
        columns.every((column) => !things[each * COLUMNS + column]),
      )
    )
  }
  return place(12, ROWS_FOR_WORDS.find(isClear) ?? 15)
}

const DASH = 16
/** Places all along a line, evenly. */
const dashesOf = (line: Line): readonly Vector[] =>
  line.slice(1).flatMap((end, i) => {
    const start = line[i]
    const far = Math.hypot(end.x - start.x, end.y - start.y)
    return Array.from({ length: Math.floor(far / DASH) }, (_, dash) => ({
      x: start.x + ((end.x - start.x) * dash * DASH) / far,
      y: start.y + ((end.y - start.y) * dash * DASH) / far,
    }))
  })

/** Words on a dark label. */
const createLabel = () => {
  const label = new Container()
  const back = new Graphics()
  const text = createWords("", 19, () => write(text.text))
  label.addChild(back, text)
  const write = (words: string) => {
    text.text = words
    const [width, height] = [text.width + 32, text.height + 14]
    back
      .clear()
      .roundRect(-width / 2, -height / 2, width, height, height / 2)
      .fill({ color: 0x2a2a30, alpha: 0.92 })
  }
  return { label, write }
}

/** Shows on the ground what to do first, one thing after another. */
export const createHints = () => {
  const hints = new Container()
  const dotLayer = new Container()
  const dots = createPool(dotLayer, () =>
    new Graphics().circle(0, 0, 4).fill(0xffffff),
  )
  const ring = new Graphics()
    .circle(0, 0, 24)
    .stroke({ width: 4, color: 0xffffff })
  const { label, write } = createLabel()
  hints.addChild(dotLayer, ring, label)
  hints.alpha = 0
  let shown: Hint | null = null

  return {
    hints,
    draw(state: State, moment: Moment) {
      const hint = hintFor(state)
      const isSame = hint?.words === shown?.words
      hints.alpha = ease(hints.alpha, hint && isSame ? 1 : 0, 0.12, moment)
      // The last one goes before the next one comes.
      if (isSame) shown = hint
      else if (hints.alpha < 0.03) {
        shown = hint
        if (hint) {
          write(hint.words)
          label.position.copyFrom(placeForWords(state.factory.things, hint))
        }
      }
      hints.visible = shown !== null
      if (!shown) return

      const { lines, click } = shown
      ring.visible = click !== undefined
      if (click) {
        ring.position.copyFrom(click)
        ring.scale.set(1 + Math.sin(moment.seconds * 5) * 0.1)
      }
      for (const line of lines) {
        dashesOf(line).forEach((dash, i) => {
          // A wave runs along the line, the way it is to be laid.
          const wave = (moment.seconds * 1.2 + 9 - (i % 24) / 24) % 1
          const dot = dots.next()
          dot.position.copyFrom(dash)
          dot.scale.set(0.6 + 0.8 * Math.max(0, 1 - wave * 4))
        })
      }
      dots.finish()
    },
  }
}
