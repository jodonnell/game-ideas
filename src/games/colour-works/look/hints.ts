import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import { feedsOf, isPainted, isTaken, type Factory } from "../sim/factory"
import { BLUE, isClose, YELLOW, type Colour } from "../sim/colour"
import {
  CELL,
  cellNear,
  centreOf,
  COLUMNS,
  inletOf,
  neighbour,
  type Side,
} from "../sim/ground"
import { PARTS } from "../sim/picture"
import type { State } from "../sim/rules"
import { ease, type Moment } from "./moment"
import { createPool } from "./pool"
import type { PartId } from "./shapes"
import { createLabel } from "./words"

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
/** Where to draw a paint from: the first that no belt runs along. */
const BLUE_SHORES = [place(5, 2), place(4, 3), place(4, 1)]
const YELLOW_SHORES = [place(6, 7), place(6, 8), place(6, 9)]
const freeShore = (things: Factory["things"], shores: readonly Vector[]) =>
  shores.find(({ x, y }) => {
    const cell = cellNear({ x: x + 3 * CELL, y })
    const thing = things[cell]
    return !thing || thing.kind !== "belt" || /up|down/.test(thing.lanes[0].to)
  }) ?? shores[0]

/** To the inlet of a part, along its row. */
const toInlet = (part: number, { x, y }: Vector): Line => {
  const inlet = centreOf(inletOf(part))
  const end = { x: inlet.x - CELL * 0.4, y: inlet.y }
  if (y === inlet.y) return [{ x, y }, end]
  // Out to the right first, as paint comes in from above and below.
  const out = Math.min(x + 2 * CELL, end.x - CELL)
  return [{ x, y }, { x: out, y }, { x: out, y: inlet.y }, end]
}

/** Into a mixer from above or below, or from the left if it is taken there. */
const intoMixer = (
  things: Factory["things"],
  mixer: number,
  shore: Vector,
): Line => {
  const middle = centreOf(mixer)
  const side: Side = shore.y < middle.y ? "up" : "down"
  const thing = things[mixer]
  const isOut = thing?.kind === "mixer" && thing.to === side
  if (!isOut && !feedsOf(things, mixer).includes(side)) {
    return [shore, { x: middle.x, y: shore.y }, middle]
  }
  const x = middle.x - 2 * CELL
  return [shore, { x, y: shore.y }, { x, y: middle.y }, middle]
}

/** The pump or mixer that a line of belts comes from, into a cell. */
const sourceOf = (
  things: Factory["things"],
  start: number,
  into: Side,
): number | null => {
  let back = into
  let cell = neighbour(start, back)
  for (let far = 0; far < things.length && cell !== null; far += 1) {
    const thing = things[cell]
    if (thing?.kind !== "belt") return thing ? cell : null
    // Under or over a bridge it goes straight on.
    const isBridge = thing.lanes.length > 1
    const feed = isBridge ? back : feedsOf(things, cell)[0]
    if (!feed) return null
    back = feed
    cell = neighbour(cell, back)
  }
  return null
}

/** The paint that a line of belts brings into a cell. */
const paintInto = (
  things: Factory["things"],
  start: number,
  into: Side,
): Colour | null => {
  const source = sourceOf(things, start, into)
  const thing = source === null ? null : things[source]
  return thing && thing.kind !== "belt" ? thing.colour : null
}

/** What to do next, for a player who has never mixed anything. */
const hintFor = ({ factory, drag }: State, hasKeys: boolean): Hint | null => {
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
      words: `${hasKeys ? "Hold Space" : "Drag"} from the blue lake to the sky`,
      lines: [toInlet(0, place(4, 1))],
    }
  }
  if (mixer < 0) {
    return {
      words: `The leaves want green. ${hasKeys ? "Press Space" : "Click"} here for a mixer`,
      lines: [],
      click: FIRST_MIXER,
    }
  }
  const mixes = things.map((thing) =>
    thing?.kind === "mixer" ? thing.colour : null,
  )
  const isMixing = mixes.some((mix) => mix !== null)
  if (!isMixing && feedsOf(things, mixer).length < 2) {
    const paints = feedsOf(things, mixer).map((side) =>
      paintInto(things, mixer, side),
    )
    // They have a plan of their own.
    if (paints.some((paint) => paint && paint !== BLUE && paint !== YELLOW)) {
      return null
    }
    const shores = [
      ...(paints.includes(BLUE) ? [] : [freeShore(things, BLUE_SHORES)]),
      ...(paints.includes(YELLOW) ? [] : [freeShore(things, YELLOW_SHORES)]),
    ]
    return {
      words:
        shores.length === 2
          ? "Lead blue into it, and yellow"
          : paints.includes(BLUE)
            ? "Now yellow"
            : "Now blue",
      lines: shores.map((shore) => intoMixer(things, mixer, shore)),
    }
  }
  const green = mixes.findIndex((mix) => mix && isClose(mix, PARTS[1].wants))
  // Its paint may be on the way to somewhere else already.
  const out = things[green]
  const isLoose = out?.kind === "mixer" && !isTaken(things, green, out.to)
  return isLoose && !isFed(1)
    ? {
        words: `Now ${hasKeys ? "hold Space" : "drag"} from the mixer to the leaves`,
        lines: [toInlet(1, centreOf(green))],
      }
    : null
}

/** What to say of a part when nothing has happened for a while. */
const WANTS: Readonly<Record<PartId, string>> = {
  sky: "The sky wants blue",
  leaves: "The leaves want green",
  hill: "The hill wants a yellower green",
  trunk: "The trunk wants brown",
  walls: "The house wants pink",
  roof: "The roof wants an earthy orange",
}
/** Nothing is built and nothing painted for so long before it is said. */
const QUIET_SECONDS = 12

/**
 * A mixer brings a part the right paints but not enough of one, and has no side
 * left for more.
 */
const fullMixerFor = (
  { things, parts }: Factory,
  part: number,
): number | null => {
  const source = sourceOf(things, inletOf(part), "left")
  const { wrong } = parts[part]
  if (source === null || things[source]?.kind !== "mixer" || !wrong) return null
  const { wants } = PARTS[part]
  const isSpoilt = (["red", "yellow", "blue"] as const).some(
    (paint) => wrong[paint] > 0 && wants[paint] === 0,
  )
  if (isSpoilt) return null
  return feedsOf(things, source).length === 3 ? source : null
}

/** Points to the next part to paint, but not to how. */
const nudgeFor = ({ factory, drag }: State): Hint | null => {
  const part = PARTS.findIndex((_, each) => !isPainted(factory, each))
  if (drag || part < 0) return null
  const full = fullMixerFor(factory, part)
  if (full !== null) {
    return {
      words: "This mixer is full. Lead it into another",
      lines: [],
      click: centreOf(full),
    }
  }
  const click = centreOf(inletOf(part))
  return { words: WANTS[PARTS[part].id], lines: [], click }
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
  const { label, write } = createLabel(19)
  hints.addChild(dotLayer, ring, label)
  hints.alpha = 0
  let shown: Hint | null = null
  let last: Factory | null = null
  let quietSince = 0
  let pointer: State["pointer"] = null
  /** Whether they play without a mouse. */
  let hasKeys = false
  /** Whether nothing has been built or painted for a while. */
  const isQuiet = (factory: Factory, { seconds }: Moment) => {
    const isSame =
      last?.things.every(
        (thing, cell) => thing?.kind === factory.things[cell]?.kind,
      ) &&
      last.parts.every((part, i) => part.filled === factory.parts[i].filled)
    if (!isSame) quietSince = seconds
    last = factory
    return seconds - quietSince > QUIET_SECONDS
  }

  return {
    hints,
    draw(state: State, moment: Moment) {
      const { push } = state
      if (push.x !== 0 || push.y !== 0) hasKeys = true
      if (state.pointer !== pointer) hasKeys = false
      pointer = state.pointer
      const isLong = isQuiet(state.factory, moment)
      const hint = hintFor(state, hasKeys) ?? (isLong ? nudgeFor(state) : null)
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
