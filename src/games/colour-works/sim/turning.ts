import {
  belt,
  feedsOf,
  forked,
  GAP,
  hasWay,
  isTaken,
  pump,
  type Belt,
  type Blob,
  type Lane,
  type Thing,
  type Things,
} from "./factory"
import {
  clockwise,
  lakeAt,
  lakeBeside,
  neighbour,
  opposite,
  SIDES,
  type Side,
} from "./ground"

type Visit = Readonly<{
  cell: number
  /** What stood here before the drag came. */
  was: Thing | null
  /** What stood in the cell before this one, until the drag left it. */
  wasLeft: Thing | null
}>
/** A line that is being laid, from where the button went down. */
export type Drag = Readonly<{
  path: readonly Visit[]
  /** If it never moved, it is a click. */
  hasMoved: boolean
}>
export type Laid = Readonly<{ things: Things; drag: Drag }>

/** Where an exit does no harm: not into a lake, or against what comes in. */
export const freeSide = (
  things: Things,
  cell: number,
  wanted: Side,
  taken: readonly Side[] = [],
): Side => {
  const feeds = [...feedsOf(things, cell), ...taken]
  const second = clockwise(wanted)
  const sides = [wanted, second, opposite(wanted), opposite(second)]
  return (
    sides.find((side) => {
      const next = neighbour(cell, side)
      return next !== null && !lakeAt(next) && !feeds.includes(side)
    }) ?? wanted
  )
}

/**
 * Where an exit goes when a line comes in there: best to where nothing stands, as
 * it would lead into another line unasked.
 */
const quietSide = (things: Things, cell: number, cameBy: Side): Side => {
  const built = SIDES.filter((side) => things[neighbour(cell, side) ?? cell])
  const side = freeSide(things, cell, cameBy, [opposite(cameBy), ...built])
  const isQuiet = side !== opposite(cameBy) && !built.includes(side)
  return isQuiet ? side : freeSide(things, cell, cameBy, [opposite(cameBy)])
}

/**
 * A lane whose paint all goes out by one side. Paint that went two ways could be
 * side by side, so what has no place in a single row goes.
 */
const leadBy = (lane: Lane, to: Side): Lane => {
  const blobs: Blob[] = []
  for (const blob of lane.blobs.toSorted((a, b) => b.at - a.at)) {
    const ahead = blobs.at(-1)
    if (!ahead || ahead.at - blob.at >= GAP) blobs.push({ ...blob, to })
  }
  return { to, fork: null, blobs }
}

/** Aims a belt that a line may come straight over, from the other side. */
export const aimBelt = (
  things: Things,
  cell: number,
  thing: Belt,
  to: Side,
  cameBy: Side | null,
): Belt => {
  const { lanes } = thing
  const [lane] = lanes
  if (lanes.length === 1 && hasWay(lane, to)) return thing
  const isAcross = (each: Lane) => each.to !== to && each.to !== opposite(to)
  const other = lanes.find(isAcross)
  if (
    cameBy === to &&
    other &&
    !other.fork &&
    isTaken(things, cell, other.to)
  ) {
    const own = lanes.find((each) => !isAcross(each))
    // It goes straight on now, so what came round a corner has no place on it.
    const blobs = other.blobs.filter(({ from }) => from === opposite(other.to))
    const over = own?.to === to ? own : { to, fork: null, blobs: [] }
    return { kind: "belt", lanes: [{ ...other, blobs }, over] }
  }
  if (lanes.length > 1) return belt(to)
  // Nothing goes back out where it came in.
  const blobs = lane.blobs.filter(({ from }) => from !== to)
  const aimed = (way: Side): Belt => ({
    kind: "belt",
    lanes: [leadBy({ ...lane, blobs }, way)],
  })
  // What comes in from there is turned around, but there may be more.
  const isFed = feedsOf(things, cell).some((feed) => feed !== to)
  const isFree = isFed || !feedsOf(things, cell).includes(to)
  const isSplit = isFree && isTaken(things, cell, lane.to)
  return isSplit ? forked(aimed(lane.to), to) : aimed(to)
}

/** Whether a line came to a place along a belt that led there already. */
export const isJoined = ({ path }: Drag, i: number, cameBy: Side): boolean => {
  // The place where it began was old if anything stood there when it left.
  const before = i === 1 ? path[1].wasLeft : i > 0 ? path[i - 1].was : null
  return before?.kind === "belt" && before.lanes.some((l) => hasWay(l, cameBy))
}

/** What a cell becomes when a line leaves it by a side. */
export const aim = (
  { things, drag }: Laid,
  cell: number,
  to: Side,
  cameBy: Side | null,
): Thing => {
  const thing = things[cell]
  if (!thing) {
    const paint = lakeBeside(cell)
    return paint ? pump(paint, to) : belt(to)
  }
  if (thing.kind !== "belt") {
    if (hasWay(thing, to)) return thing
    const isFree = !feedsOf(things, cell).includes(to)
    const isSplit = isFree && isTaken(things, cell, thing.to)
    return isSplit ? forked(thing, to) : { ...thing, to, fork: null }
  }
  // What this line has just laid here turns. Only what stood here splits.
  const { was } = drag.path[drag.path.length - 1]
  const [lane] = thing.lanes
  const isNew =
    cameBy !== null &&
    thing.lanes.length === 1 &&
    !(was?.kind === "belt" && was.lanes.some((old) => hasWay(old, lane.to)))
  if (isNew) return belt(to)
  // A line that begins at a bridge goes on along it. One that comes along a belt
  // to its corner splits it there.
  const isBridge = thing.lanes.length > 1
  if (cameBy && !isBridge && isJoined(drag, drag.path.length - 1, cameBy)) {
    return aimBelt(things, cell, thing, to, null)
  }
  return aimBelt(things, cell, thing, to, isBridge ? (cameBy ?? to) : cameBy)
}

/** What splits goes on by its other exit alone, if one of them is gone. */
export const withoutExit = <Splitting extends Thing>(
  thing: Splitting,
  side: Side,
): Splitting => {
  const exits: Pick<Lane, "to" | "fork"> =
    thing.kind === "belt" ? thing.lanes[0] : thing
  const { to, fork } = exits
  if (!fork || !hasWay(exits, side)) return thing
  const left = to === side ? fork.to : to
  if (thing.kind !== "belt") return { ...thing, to: left, fork: null }
  const [lane] = thing.lanes
  const blobs = lane.blobs.filter((blob) => blob.to !== side)
  return { ...thing, lanes: [leadBy({ ...lane, blobs }, left)] }
}

/** What a cell becomes when a line comes into it, going a certain way. */
export const receive = (things: Things, cell: number, way: Side): Thing => {
  const thing = things[cell]
  if (!thing) return belt(way)
  if (thing.kind === "belt") {
    const isAgainst =
      thing.lanes.length === 1 && thing.lanes[0].to === opposite(way)
    return isAgainst ? belt(way) : withoutExit(thing, opposite(way))
  }
  if (thing.kind === "pump") return thing
  const whole = withoutExit(thing, opposite(way))
  return whole.kind === "mixer" && whole.to === opposite(way)
    ? { ...whole, to: quietSide(things, cell, way) }
    : whole
}
