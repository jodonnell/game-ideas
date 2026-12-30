import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { blend, isClose, stirIn, type Colour } from "./colour"
import {
  CELLS,
  inletOf,
  isInlet,
  neighbour,
  opposite,
  SIDES,
  type Side,
} from "./ground"
import { PARTS } from "./picture"

/** How long a blob takes over a cell. */
export const BELT_STEPS = STEPS_PER_SECOND / 4
/** How far apart blobs stay on a belt, counted like `at`. */
export const GAP = BELT_STEPS / 2
/** From one blob of a pump to the next. */
export const PUMP_STEPS = STEPS_PER_SECOND / 2
export const MIX_STEPS = STEPS_PER_SECOND / 4

export type Blob = Readonly<{
  colour: Colour
  /** The side it came in by. */
  from: Side
  /** How far it is over the cell, from 0 to `BELT_STEPS`. */
  at: number
  /** Whether it moved in the last step. */
  isMoving: boolean
}>
export type Lane = Readonly<{
  to: Side
  /** The one furthest along is first. */
  blobs: readonly Blob[]
}>

type Pump = Readonly<{
  kind: "pump"
  to: Side
  colour: Colour
  /** Steps until it has a blob ready. */
  wait: number
}>
/** With two lanes, they cross each other, and the second goes over the first. */
export type Belt = Readonly<{
  kind: "belt"
  lanes: readonly [Lane] | readonly [Lane, Lane]
}>
type Mixer = Readonly<{
  kind: "mixer"
  to: Side
  /** The blob it is mixing, until that has left. */
  colour: Colour | null
  /** Steps until that is ready. */
  wait: number
}>
export type Thing = Pump | Belt | Mixer

type PartState = Readonly<{
  /** How many blobs of the right colour it has. */
  filled: number
  /** The wrong colour that muddied it, until a right one comes. */
  wrong: Colour | null
  /** What it is painted with: all the right blobs together, as they were. */
  paint: Colour
}>

export type Factory = Readonly<{
  /** What stands in each cell. */
  things: readonly (Thing | null)[]
  /** In the order of `PARTS`. */
  parts: readonly PartState[]
}>

export const EMPTY: Factory = {
  things: Array(CELLS).fill(null),
  parts: PARTS.map(({ wants }) => ({ filled: 0, wrong: null, paint: wants })),
}

export const pump = (colour: Colour, to: Side): Pump => ({
  kind: "pump",
  to,
  colour,
  wait: 0,
})
export const belt = (to: Side): Belt => ({
  kind: "belt",
  lanes: [{ to, blobs: [] }],
})
export const crossing = (under: Side, over: Side): Belt => ({
  kind: "belt",
  lanes: [
    { to: under, blobs: [] },
    { to: over, blobs: [] },
  ],
})
export const mixer = (to: Side): Mixer => ({
  kind: "mixer",
  to,
  colour: null,
  wait: 0,
})

export const isPainted = ({ parts }: Factory, part: number): boolean =>
  parts[part].filled >= PARTS[part].amount

export const isAllPainted = (factory: Factory): boolean =>
  PARTS.every((_, part) => isPainted(factory, part))

/** The lane that takes what comes in by a side. */
export const laneFrom = ({ lanes }: Belt, side: Side): Lane | undefined =>
  lanes.length === 1
    ? lanes.find(({ to }) => to !== side)
    : lanes.find(({ to }) => to === opposite(side))

const isRoomBehind = (blob: Blob | undefined) => !blob || blob.at >= GAP

const next = (
  things: Factory["things"],
  cell: number,
  side: Side,
): Thing | null => {
  const beside = neighbour(cell, side)
  return beside === null ? null : things[beside]
}

/** How far the first blob of a lane can go, so as not to touch the one ahead. */
const endOf = (things: Factory["things"], cell: number, { to }: Lane) => {
  const ahead = next(things, cell, to)
  const last =
    ahead?.kind === "belt" && laneFrom(ahead, opposite(to))?.blobs.at(-1)
  return last ? Math.min(BELT_STEPS, BELT_STEPS + last.at - GAP) : BELT_STEPS
}

const moveBlobs = (blobs: readonly Blob[], end: number): readonly Blob[] => {
  let limit = end
  return blobs.map((blob) => {
    const at = Math.max(blob.at, Math.min(blob.at + 1, limit))
    limit = at - GAP
    return { ...blob, at, isMoving: at > blob.at }
  })
}

const mapLanes = ({ lanes }: Belt, change: (lane: Lane) => Lane): Belt => ({
  kind: "belt",
  lanes:
    lanes.length === 1
      ? [change(lanes[0])]
      : [change(lanes[0]), change(lanes[1])],
})

/** What a thing does by itself in a step. */
const work = (
  things: Factory["things"],
  thing: Thing | null,
  cell: number,
): Thing | null => {
  if (thing?.kind === "belt") {
    return mapLanes(thing, (lane) => ({
      ...lane,
      blobs: moveBlobs(lane.blobs, endOf(things, cell, lane)),
    }))
  }
  return thing && { ...thing, wait: Math.max(0, thing.wait - 1) }
}

const hasExit = (thing: Thing | null, side: Side): boolean =>
  thing?.kind === "belt"
    ? thing.lanes.some(({ to }) => to === side)
    : thing?.to === side

/** The sides by which paint can come into a cell. */
export const feedsOf = (
  things: Factory["things"],
  cell: number,
): readonly Side[] =>
  SIDES.filter((side) => hasExit(next(things, cell, side), opposite(side)))

/** The lanes that paint can get to from a pump, as things stand. */
export const reached = (things: Factory["things"]): ReadonlySet<Lane> => {
  const lanes = new Set<Lane>()
  /** How many sides of each mixer get paint. */
  const fed = new Map<number, number>()
  const exits = things.flatMap((thing, cell) =>
    thing?.kind === "pump" ? [{ cell, to: thing.to }] : [],
  )
  // An array goes on to what is added to it on the way.
  for (const { cell, to } of exits) {
    const ahead = neighbour(cell, to)
    const thing = ahead === null ? null : things[ahead]
    if (ahead === null || !thing) continue
    if (thing.kind === "belt") {
      const lane = laneFrom(thing, opposite(to))
      if (!lane || lanes.has(lane)) continue
      lanes.add(lane)
      exits.push({ cell: ahead, to: lane.to })
    } else if (thing.kind === "mixer" && thing.to !== opposite(to)) {
      const count = (fed.get(ahead) ?? 0) + 1
      fed.set(ahead, count)
      const sides = feedsOf(things, ahead).filter((side) => side !== thing.to)
      if (count > 1 && count === sides.length) {
        exits.push({ cell: ahead, to: thing.to })
      }
    }
  }
  return lanes
}

/** Whether anything takes the paint that leaves a cell by a side. */
export const isTaken = (
  things: Factory["things"],
  cell: number,
  side: Side,
): boolean => {
  const ahead = neighbour(cell, side)
  const thing = next(things, cell, side)
  if (thing?.kind === "belt") return laneFrom(thing, opposite(side)) != null
  if (thing?.kind === "mixer") return thing.to !== opposite(side)
  return ahead !== null && isInlet(ahead)
}

/** The paint that is ready to leave a thing by a side. */
const readyAt = (thing: Thing | null, side: Side): Colour | null => {
  if (thing?.kind === "belt") {
    const first = thing.lanes.find(({ to }) => to === side)?.blobs[0]
    return first?.at === BELT_STEPS ? first.colour : null
  }
  return thing?.to === side && thing.wait === 0 ? thing.colour : null
}

const withoutReady = (thing: Thing, side: Side): Thing =>
  thing.kind === "belt"
    ? mapLanes(thing, (lane) =>
        lane.to === side ? { ...lane, blobs: lane.blobs.slice(1) } : lane,
      )
    : thing.kind === "pump"
      ? { ...thing, wait: PUMP_STEPS }
      : { ...thing, colour: null }

/** What a part becomes of a blob. */
const paint = (state: PartState, part: number, colour: Colour): PartState =>
  isClose(colour, PARTS[part].wants)
    ? {
        filled: state.filled + 1,
        wrong: null,
        paint: stirIn(state.paint, colour, 1 / (state.filled + 1)),
      }
    : { ...state, filled: Math.max(0, state.filled - 1), wrong: colour }

/** All sides, so that the one that was served last has its turn last. */
const sidesAfter = (side: Side) => {
  const first = SIDES.indexOf(side) + 1
  return [...SIDES.slice(first), ...SIDES.slice(0, first)]
}

/** Where nothing goes in, for as long as a line that leads there is being laid. */
type Gate = Readonly<{ cell: number; side: Side }>

/** The factory after one more step. */
export const flow = (factory: Factory, gate: Gate | null = null): Factory => {
  const things = factory.things.map((thing, cell) =>
    work(factory.things, thing, cell),
  )

  const ready = (cell: number, side: Side) =>
    gate?.cell === cell && gate.side === side
      ? null
      : readyAt(next(things, cell, side), opposite(side))
  /** Takes what is ready to come into a cell by a side, if anything is. */
  const take = (cell: number, side: Side): Colour | null => {
    const source = neighbour(cell, side)
    const thing = source === null ? null : things[source]
    const colour = ready(cell, side)
    if (source === null || !thing || !colour) return null
    things[source] = withoutReady(thing, opposite(side))
    return colour
  }
  const fill = (cell: number, thing: Belt, lane: Lane): Lane => {
    const last = lane.blobs.at(-1)
    if (!isRoomBehind(last)) return lane
    for (const from of sidesAfter(last?.from ?? "left")) {
      if (laneFrom(thing, from) !== lane) continue
      const colour = take(cell, from)
      if (colour) {
        const blob: Blob = { colour, from, at: 0, isMoving: true }
        return { ...lane, blobs: [...lane.blobs, blob] }
      }
    }
    return lane
  }

  /** It takes from all sides at once, so that none gets ahead. */
  const mix = (cell: number, thing: Mixer): Mixer => {
    const feeds = feedsOf(things, cell).filter((side) => side !== thing.to)
    const isReady = feeds.every((side) => ready(cell, side))
    if (thing.colour || feeds.length < 2 || !isReady) return thing
    const colours = feeds.flatMap((side) => take(cell, side) ?? [])
    return { ...thing, colour: blend(colours), wait: MIX_STEPS }
  }

  things.forEach((thing, cell) => {
    if (thing?.kind === "mixer") things[cell] = mix(cell, thing)
    if (thing?.kind === "belt") {
      things[cell] = mapLanes(thing, (lane) => fill(cell, thing, lane))
    }
  })
  const isOver = isAllPainted(factory)
  const parts = factory.parts.map((state, part) => {
    const isFull = isPainted(factory, part)
    if (isFull && !isOver) return state
    const colour = take(inletOf(part), "left")
    return colour && !isFull ? paint(state, part, colour) : state
  })
  return { things, parts }
}
