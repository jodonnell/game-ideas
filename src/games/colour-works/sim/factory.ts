import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { blend, isClose, isSame, stirIn, type Colour } from "./colour"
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
export const BELT_STEPS = STEPS_PER_SECOND / 5
/** How far apart blobs stay on a belt, counted like `at`. */
export const GAP = BELT_STEPS / 2
/** Where a blob chooses its way in a belt that splits: in the middle. */
const SPLIT_AT = BELT_STEPS / 2
/** From one blob of a pump to the next. */
export const PUMP_STEPS = STEPS_PER_SECOND / 2
export const MIX_STEPS = STEPS_PER_SECOND / 4

export type Blob = Readonly<{
  colour: Colour
  /** The side it came in by. */
  from: Side
  /** The side it goes out by, or null for as long as a split can choose. */
  to: Side | null
  /** How far it is over the cell, from 0 to `BELT_STEPS`. */
  at: number
  /** Whether it moved in the last step. */
  isMoving: boolean
}>
/** A second exit. What comes goes out by each of the two in turn. */
type Fork = Readonly<{
  to: Side
  /** Whether it is the turn of this one. */
  isNext: boolean
}>
export type Lane = Readonly<{
  to: Side
  /** Only where no other lane crosses it. */
  fork: Fork | null
  /** The one furthest along is first. */
  blobs: readonly Blob[]
}>

type Pump = Readonly<{
  kind: "pump"
  to: Side
  fork: Fork | null
  colour: Colour
  /** Steps until it has a blob ready. */
  wait: number
}>
/** With two lanes, they cross each other, and the second goes over the first. */
export type Belt = Readonly<{
  kind: "belt"
  lanes: readonly [Lane] | readonly [Lane, Lane]
}>
export type Mixer = Readonly<{
  kind: "mixer"
  to: Side
  fork: Fork | null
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

/** What stands in each cell. */
export type Things = readonly (Thing | null)[]
export type Factory = Readonly<{
  things: Things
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
  fork: null,
  colour,
  wait: 0,
})
export const belt = (to: Side): Belt => ({
  kind: "belt",
  lanes: [{ to, fork: null, blobs: [] }],
})
export const mixer = (to: Side): Mixer => ({
  kind: "mixer",
  to,
  fork: null,
  colour: null,
  wait: 0,
})

/** The same thing, with a second exit. */
export const forked = <Forking extends Thing>(
  thing: Forking,
  to: Side,
): Forking => {
  const fork: Fork = { to, isNext: true }
  if (thing.kind !== "belt") return { ...thing, fork }
  const [lane] = thing.lanes
  // What isn't past the middle can still choose.
  const blobs = lane.blobs.map((blob) =>
    blob.at > SPLIT_AT ? blob : { ...blob, to: null },
  )
  return { ...thing, lanes: [{ ...lane, fork, blobs }] }
}

/** Whether a belt's lane or a mixer lets paint out by a side. */
export const hasWay = (
  exits: Readonly<{ to: Side; fork: Fork | null }>,
  side: Side,
) => exits.to === side || exits.fork?.to === side

export const isPainted = ({ parts }: Factory, part: number): boolean =>
  parts[part].filled >= PARTS[part].amount

export const isAllPainted = (factory: Factory): boolean =>
  PARTS.every((_, part) => isPainted(factory, part))

/** The lane that takes what comes in by a side. */
export const laneFrom = ({ lanes }: Belt, side: Side): Lane | undefined =>
  lanes.length === 1
    ? lanes.find((lane) => !hasWay(lane, side))
    : lanes.find(({ to }) => to === opposite(side))

const isRoomBehind = (blob: Blob | undefined) => !blob || blob.at >= GAP

const next = (things: Things, cell: number, side: Side): Thing | null => {
  const beside = neighbour(cell, side)
  return beside === null ? null : things[beside]
}

/** How far the first blob that goes out by a side can go, to touch none ahead. */
const endOf = (things: Things, cell: number, to: Side) => {
  const ahead = next(things, cell, to)
  const last =
    ahead?.kind === "belt" && laneFrom(ahead, opposite(to))?.blobs.at(-1)
  return last ? Math.min(BELT_STEPS, BELT_STEPS + last.at - GAP) : BELT_STEPS
}

const moveBlobs = (
  things: Things,
  cell: number,
  { blobs }: Lane,
): readonly Blob[] => {
  const moved: Blob[] = []
  for (const blob of blobs) {
    // Past a split, those that go the other way are no hindrance.
    const ahead = moved.filter(({ to }) => !to || !blob.to || to === blob.to)
    const end = blob.to ? endOf(things, cell, blob.to) : SPLIT_AT
    const limit = Math.min(end, ...ahead.map((each) => each.at - GAP))
    const at = Math.max(blob.at, Math.min(blob.at + 1, limit))
    moved.push({ ...blob, at, isMoving: at > blob.at })
  }
  return moved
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
  things: Things,
  thing: Thing | null,
  cell: number,
): Thing | null => {
  if (thing?.kind === "belt") {
    return mapLanes(thing, (lane) => ({
      ...lane,
      blobs: moveBlobs(things, cell, lane),
    }))
  }
  return thing && { ...thing, wait: Math.max(0, thing.wait - 1) }
}

const hasExit = (thing: Thing | null, side: Side): boolean =>
  thing?.kind === "belt"
    ? thing.lanes.some((lane) => hasWay(lane, side))
    : thing !== null && hasWay(thing, side)

/** The sides by which paint can come into a cell. */
export const feedsOf = (things: Things, cell: number): readonly Side[] =>
  SIDES.filter((side) => hasExit(next(things, cell, side), opposite(side)))

/** The lanes that paint can get to from a pump, as things stand. */
export const reached = (things: Things): ReadonlySet<Lane> => {
  const lanes = new Set<Lane>()
  /** How many sides of each mixer get paint. */
  const fed = new Map<number, number>()
  const exits: { cell: number; to: Side }[] = []
  const goOn = (cell: number, { to, fork }: Lane | Mixer | Pump) => {
    exits.push({ cell, to })
    if (fork) exits.push({ cell, to: fork.to })
  }
  things.forEach((thing, cell) => {
    if (thing?.kind === "pump") goOn(cell, thing)
  })
  // An array goes on to what is added to it on the way.
  for (const { cell, to } of exits) {
    const ahead = neighbour(cell, to)
    const thing = ahead === null ? null : things[ahead]
    if (ahead === null || !thing) continue
    if (thing.kind === "belt") {
      const lane = laneFrom(thing, opposite(to))
      if (!lane || lanes.has(lane)) continue
      lanes.add(lane)
      goOn(ahead, lane)
    } else if (thing.kind === "mixer" && !hasWay(thing, opposite(to))) {
      const count = (fed.get(ahead) ?? 0) + 1
      fed.set(ahead, count)
      const inputs = inputsOf(things, ahead).length
      if (count > 1 && count === inputs) goOn(ahead, thing)
    }
  }
  return lanes
}

/** The sides by which a mixer gets paint: those that aren't its own exits. */
export const inputsOf = (things: Things, cell: number): readonly Side[] =>
  feedsOf(things, cell).filter((side) => !hasExit(things[cell], side))

/** Whether anything takes the paint that leaves a cell by a side. */
export const isTaken = (things: Things, cell: number, side: Side): boolean => {
  const ahead = neighbour(cell, side)
  const thing = next(things, cell, side)
  if (thing?.kind === "belt") return laneFrom(thing, opposite(side)) != null
  if (thing?.kind === "mixer") return !hasWay(thing, opposite(side))
  return ahead !== null && isInlet(ahead)
}

/** The blob that waits at the end of a belt to leave by a side. */
const lastAt = (thing: Belt, side: Side): Blob | undefined =>
  thing.lanes
    .flatMap(({ blobs }) => blobs)
    .find(({ to, at }) => to === side && at === BELT_STEPS)

/** The paint that is ready to leave a thing by a side. */
export const readyAt = (thing: Thing | null, side: Side): Colour | null => {
  if (thing?.kind === "belt") return lastAt(thing, side)?.colour ?? null
  return thing && hasExit(thing, side) && thing.wait === 0 ? thing.colour : null
}

/** Whether a blob waits in a belt that splits, and may go either way. */
const isUndecided = ({ to, at, isMoving }: Blob) =>
  !to && (at === SPLIT_AT || !isMoving)

/**
 * Whether paint is ready to leave a thing by a side, or could be soon. Of two belts
 * that split before the same mixer, each would wait for ever for the other to be ready.
 */
const canCome = (thing: Thing | null, side: Side): boolean =>
  readyAt(thing, side) !== null ||
  (thing?.kind === "belt" &&
    thing.lanes.some(
      (lane) =>
        hasWay(lane, side) &&
        lane.blobs.some((blob) => blob.to === side || isUndecided(blob)),
    ))

const withoutReady = (thing: Thing, side: Side): Thing => {
  if (thing.kind === "belt") {
    const gone = lastAt(thing, side)
    return mapLanes(thing, (lane) => ({
      ...lane,
      blobs: lane.blobs.filter((blob) => blob !== gone),
    }))
  }
  const fork = thing.fork && { ...thing.fork, isNext: side !== thing.fork.to }
  return thing.kind === "pump"
    ? { ...thing, fork, wait: PUMP_STEPS }
    : { ...thing, fork, colour: null }
}

/** What a part becomes of a blob. */
const paint = (state: PartState, part: number, colour: Colour): PartState =>
  isClose(colour, PARTS[part].wants)
    ? {
        filled: state.filled + 1,
        wrong: null,
        paint: stirIn(state.paint, colour, 1 / (state.filled + 1)),
      }
    : { ...state, filled: Math.max(0, state.filled - 1), wrong: colour }

/** Where nothing goes in, for as long as a line that leads there is being laid. */
type Gate = Readonly<{ cell: number; side: Side }>

/** The factory after one more step. */
export const flow = (factory: Factory, gate: Gate | null = null): Factory => {
  const things = factory.things.map((thing, cell) =>
    work(factory.things, thing, cell),
  )

  /** Whether what leaves a cell by a side would go on right away. */
  const hasRoom = (cell: number, side: Side): boolean => {
    const ahead = neighbour(cell, side)
    if (ahead === null || !isTaken(things, cell, side)) return false
    const thing = things[ahead]
    if (thing?.kind === "belt") {
      return isRoomBehind(laneFrom(thing, opposite(side))?.blobs.at(-1))
    }
    if (thing?.kind === "mixer") {
      const others = inputsOf(things, ahead).filter(
        (input) => input !== opposite(side),
      )
      return (
        !thing.colour &&
        others.length > 0 &&
        others.every((input) =>
          canCome(next(things, ahead, input), opposite(input)),
        )
      )
    }
    const part = PARTS.findIndex((_, each) => inletOf(each) === ahead)
    return !isPainted(factory, part) || isAllPainted(factory)
  }
  /** The exit whose turn it is, or the other if nothing can go there. */
  const wayOut = (
    cell: number,
    { to, fork }: Lane | Mixer | Pump,
    isFree: (side: Side) => boolean = () => true,
  ): Side | null => {
    if (!fork) return to
    const ways = fork.isNext ? [fork.to, to] : [to, fork.to]
    return ways.find((side) => isFree(side) && hasRoom(cell, side)) ?? null
  }
  /** Lets a blob choose in the middle of a split, or where it can't go on. */
  const split = (cell: number, lane: Lane): Lane => {
    const { fork, blobs } = lane
    const i = blobs.findIndex(isUndecided)
    if (!fork || i < 0) return lane
    const to = wayOut(cell, lane, (side) =>
      blobs.every((blob) => blob.to !== side),
    )
    if (!to) return lane
    return {
      ...lane,
      fork: { ...fork, isNext: to !== fork.to },
      blobs: blobs.with(i, { ...blobs[i], to }),
    }
  }

  const ready = (cell: number, side: Side) => {
    if (gate?.cell === cell && gate.side === side) return null
    const source = neighbour(cell, side)
    const thing = source === null ? null : things[source]
    const isTurn =
      source === null ||
      !thing ||
      thing.kind === "belt" ||
      [null, opposite(side)].includes(wayOut(source, thing))
    return isTurn ? readyAt(thing, opposite(side)) : null
  }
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
    if (!isRoomBehind(lane.blobs.at(-1))) return lane
    // Lines that join take turns by themselves: once one has let a blob go, its
    // next comes only after there is room again.
    for (const from of SIDES) {
      if (laneFrom(thing, from) !== lane) continue
      const colour = take(cell, from)
      if (colour) {
        const to = lane.fork ? null : lane.to
        const blob: Blob = { colour, from, to, at: 0, isMoving: true }
        return { ...lane, blobs: [...lane.blobs, blob] }
      }
    }
    return lane
  }

  /** It takes from all sides at once, so that none gets ahead. */
  const mix = (cell: number, thing: Mixer): Mixer => {
    const feeds = inputsOf(things, cell)
    const isReady = feeds.every((side) => ready(cell, side))
    if (feeds.length < 2 || !isReady) return thing
    if (thing.colour) {
      // What leads nowhere yet shows what would come out of it now.
      const isLed = SIDES.some(
        (side) => hasWay(thing, side) && isTaken(things, cell, side),
      )
      const mixed = blend(feeds.flatMap((side) => ready(cell, side) ?? []))
      if (isLed || isSame(mixed, thing.colour)) return thing
    }
    const colours = feeds.flatMap((side) => take(cell, side) ?? [])
    return { ...thing, colour: blend(colours), wait: MIX_STEPS }
  }

  things.forEach((thing, cell) => {
    if (thing?.kind === "mixer") things[cell] = mix(cell, thing)
    if (thing?.kind === "belt") {
      things[cell] = mapLanes(thing, (lane) =>
        split(cell, fill(cell, thing, lane)),
      )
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
