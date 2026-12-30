import type { Vector } from "@/src/sim/input"
import { BLUE, isClose, YELLOW, type Colour } from "../sim/colour"
import {
  feedsOf,
  isPainted,
  isTaken,
  type Factory,
  type Things,
} from "../sim/factory"
import {
  CELL,
  cellNear,
  CELLS,
  centreOf,
  inletOf,
  isLand,
  lakeAt,
  neighbour,
  rowOf,
  SIDES,
  type Side,
} from "../sim/ground"
import { PARTS } from "../sim/picture"
import type { State } from "../sim/rules"
import type { PartId } from "./shapes"

export type Line = readonly Vector[]
export type Hint = Readonly<{
  words: string
  /** Lines to lay, from corner to corner. */
  lines: readonly Line[]
  /** Where to click. */
  click?: Vector
}>

export const place = (column: number, row: number): Vector => ({
  x: (column + 0.5) * CELL,
  y: (row + 0.5) * CELL,
})
/** A good place for it: in the row of the leaves, on the way to them. */
const FIRST_MIXER = place(12, rowOf(inletOf(1)))
/** Where a lake ends to the right, the nearest to the first mixer first. */
const shoresOf = (paint: Colour): readonly Vector[] => {
  const far = ({ x, y }: Vector) =>
    Math.hypot(x - FIRST_MIXER.x, y - FIRST_MIXER.y)
  return Array.from({ length: CELLS }, (_, cell) => cell)
    .filter((cell) => lakeAt(cell) === paint && isLand(cell + 1))
    .map(centreOf)
    .toSorted((a, b) => far(a) - far(b))
}
const [BLUE_SHORES, YELLOW_SHORES] = [BLUE, YELLOW].map(shoresOf)
const SKY = centreOf(inletOf(0))
const SKY_SHORE = BLUE_SHORES.find(({ y }) => y === SKY.y) ?? BLUE_SHORES[0]
/** Where to draw a paint from: the first that no belt runs along. */
const freeShore = (things: Things, shores: readonly Vector[]) =>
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
const intoMixer = (things: Things, mixer: number, shore: Vector): Line => {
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
export const sourceOf = (
  things: Things,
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
  things: Things,
  start: number,
  into: Side,
): Colour | null => {
  const source = sourceOf(things, start, into)
  const thing = source === null ? null : things[source]
  return thing && thing.kind !== "belt" ? thing.colour : null
}

/**
 * What to do next, for a player who has never mixed anything. That blue and yellow
 * make green they may find out, but not if they are stuck.
 */
export const hintFor = (
  { factory, drag }: State,
  hasKeys: boolean,
  isStuck: boolean,
): Hint | null => {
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
      words: `${hasKeys ? "Hold Space or A" : "Drag"} from the blue lake to the sky`,
      lines: [toInlet(0, SKY_SHORE)],
    }
  }
  if (mixer < 0) {
    return {
      words: `The leaves want green. ${hasKeys ? "Press Space or A" : "Click"} here for a mixer`,
      lines: [],
      click: FIRST_MIXER,
    }
  }
  const mixes = things.map((thing) =>
    thing?.kind === "mixer" ? thing.colour : null,
  )
  const isMixing = mixes.some((mix) => mix !== null)
  if (!isStuck) {
    if (feedsOf(things, mixer).length > 0) return null
    const click = centreOf(mixer)
    return { words: "Lead two paints into it", lines: [], click }
  }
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
        words: `Now ${hasKeys ? "hold Space or A" : "drag"} from the mixer to the leaves`,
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
  const mixer = source === null ? null : things[source]
  if (source === null || mixer?.kind !== "mixer" || !wrong) return null
  const { wants } = PARTS[part]
  const isSpoilt = (["red", "yellow", "blue"] as const).some(
    (paint) => wrong[paint] > 0 && wants[paint] === 0,
  )
  if (isSpoilt) return null
  const { fork } = mixer
  const taken = feedsOf(things, source).length + (fork ? 2 : 1)
  return taken === SIDES.length ? source : null
}

/** Points to the next part to paint, but not to how. */
export const nudgeFor = ({ factory, drag }: State): Hint | null => {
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
  const words = WANTS[PARTS[part].id]
  // All later parts are easier for who knows that.
  const hasSplit = factory.things.some((thing) =>
    thing?.kind === "belt" ? thing.lanes[0].fork : false,
  )
  const isNews = part > 1 && !hasSplit
  return {
    words: isNews ? `${words}. Belts can branch` : words,
    lines: [],
    click,
  }
}
