import {
  belt,
  EMPTY,
  feedsOf,
  mixer,
  pump,
  type Belt,
  type Factory,
  type Lane,
  type Thing,
} from "./factory"
import {
  clockwise,
  columnOf,
  isInlet,
  isLand,
  lakeAt,
  lakeBeside,
  neighbour,
  opposite,
  rowOf,
  SIDES,
  type Side,
} from "./ground"

type Things = Factory["things"]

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
type Laid = Readonly<{ things: Things; drag: Drag }>

const put = (things: Things, cell: number, thing: Thing | null): Things =>
  things.with(cell, thing)

/** Where an exit does no harm: not into a lake, or against what comes in. */
const freeSide = (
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

/** Aims a belt that a line may come straight over, from the other side. */
const aimBelt = (
  things: Things,
  cell: number,
  { lanes }: Belt,
  to: Side,
  cameBy: Side | null,
): Belt => {
  const isAcross = (lane: Lane) => lane.to !== to && lane.to !== opposite(to)
  const other = lanes.find(isAcross)
  const beyond = other && neighbour(cell, other.to)
  const leadsOn =
    typeof beyond === "number" && (things[beyond] !== null || isInlet(beyond))
  if (cameBy === to && other && leadsOn) {
    const own = lanes.find((lane) => !isAcross(lane))
    // It goes straight on now, so what came round a corner has no place on it.
    const blobs = other.blobs.filter(({ from }) => from === opposite(other.to))
    return {
      kind: "belt",
      lanes: [{ ...other, blobs }, own?.to === to ? own : { to, blobs: [] }],
    }
  }
  const kept = lanes.length === 1 ? lanes[0].blobs : []
  return {
    kind: "belt",
    lanes: [{ to, blobs: kept.filter(({ from }) => from !== to) }],
  }
}

/** What a cell becomes when a line leaves it by a side. */
const aim = (
  things: Things,
  cell: number,
  to: Side,
  cameBy: Side | null,
): Thing => {
  const thing = things[cell]
  if (!thing) {
    const paint = lakeBeside(cell)
    return paint ? pump(paint, to) : belt(to)
  }
  return thing.kind === "belt"
    ? aimBelt(things, cell, thing, to, cameBy)
    : { ...thing, to }
}

/** What a cell becomes when a line comes into it, going a certain way. */
const receive = (things: Things, cell: number, way: Side): Thing => {
  const thing = things[cell]
  if (!thing) return belt(way)
  if (thing.kind === "belt") {
    const isAgainst =
      thing.lanes.length === 1 && thing.lanes[0].to === opposite(way)
    return isAgainst ? belt(way) : thing
  }
  return thing.kind === "mixer" && thing.to === opposite(way)
    ? { ...thing, to: freeSide(things, cell, way, [opposite(way)]) }
    : thing
}

const lineFrom = (cell: number, hasMoved: boolean): Drag => ({
  path: [{ cell, was: null, wasLeft: null }],
  hasMoved,
})

/** A line can begin on land or in a lake, but not on the wall. */
export const beginDrag = (cell: number): Drag | null =>
  isLand(cell) || lakeAt(cell) ? lineFrom(cell, false) : null

const endOf = ({ path }: Drag): number => path[path.length - 1].cell

/** The way that the line last went. */
const wayOf = ({ path }: Drag): Side | null => {
  const [before, last] = path.slice(-2)
  if (!last) return null
  return (
    SIDES.find((side) => neighbour(before.cell, side) === last.cell) ?? null
  )
}

/** Where a line can go: not into a lake, only out of one, and not to a pump. */
const canGo = ({ things, drag }: Laid, from: number, side: Side): boolean => {
  const to = neighbour(from, side)
  if (to === null) return false
  if (lakeAt(from)) return isLand(to) || lakeAt(to) !== null
  const isBack = drag.path.some(({ cell }) => cell === to)
  return isInlet(to) || (isLand(to) && (isBack || things[to]?.kind !== "pump"))
}

/** The next way to go from one cell to another, turning as seldom as it can. */
const wayTowards = (laid: Laid, to: number): Side | null => {
  const from = endOf(laid.drag)
  const last = wayOf(laid.drag)
  const right = columnOf(to) - columnOf(from)
  const down = rowOf(to) - rowOf(from)
  const across: Side = right > 0 ? "right" : "left"
  const along: Side = down > 0 ? "down" : "up"
  const ways = [
    ...(right === 0 ? [] : [across]),
    ...(down === 0 ? [] : [along]),
  ]
  if (Math.abs(down) > Math.abs(right)) ways.reverse()
  if (last && ways.includes(last)) ways.unshift(last)
  return ways.find((side) => canGo(laid, from, side)) ?? null
}

const goOne = ({ things, drag }: Laid, way: Side): Laid => {
  const { path } = drag
  const from = endOf(drag)
  const to = neighbour(from, way)
  if (to === null) return { things, drag }

  const last = path[path.length - 1]
  if (path.length > 1 && path[path.length - 2].cell === to) {
    return {
      things: put(put(things, from, last.was), to, last.wasLeft),
      drag: { path: path.slice(0, -1), hasMoved: true },
    }
  }
  const lake = lakeAt(from)
  if (lake) {
    const isShore = isLand(to) && !things[to]
    return {
      things: isShore ? put(things, to, pump(lake, way)) : things,
      drag: lineFrom(to, true),
    }
  }
  const left = put(things, from, aim(things, from, way, wayOf(drag)))
  if (!isLand(to)) return { things: left, drag: { path, hasMoved: true } }
  const visit = { cell: to, was: things[to], wasLeft: things[from] }
  return {
    things: put(left, to, receive(left, to, way)),
    drag: { path: [...path, visit], hasMoved: true },
  }
}

/** The shortest way to a cell, around whatever is in between. */
const wayAround = (laid: Laid, to: number): readonly Side[] => {
  const start = endOf(laid.drag)
  const ways = new Map<number, readonly Side[]>([[start, []]])
  // A map goes on to what is added to it on the way.
  for (const [cell, way] of ways) {
    if (cell === to) return way
    if (isInlet(cell)) continue
    for (const side of SIDES) {
      const next = neighbour(cell, side)
      if (next === null || ways.has(next) || !canGo(laid, cell, side)) continue
      ways.set(next, [...way, side])
    }
  }
  return []
}

/** Lays a line on to a cell, or as near to it as it can get. */
export const dragTo = (laid: Laid, cell: number): Laid => {
  let now = laid
  for (;;) {
    const from = endOf(now.drag)
    if (from === cell) return now
    const way = wayTowards(now, cell)
    if (!way) return wayAround(now, cell).reduce(goOne, now)
    now = goOne(now, way)
    if (endOf(now.drag) === from) return now
  }
}

/** What a click makes of a cell, or null if it does nothing there. */
export const clicked = (things: Things, cell: number): Thing | null => {
  if (!isLand(cell)) return null
  const thing = things[cell]
  if (thing?.kind === "belt") {
    const [first, second] = thing.lanes.map(({ to }) => belt(clockwise(to)))
    return second
      ? { kind: "belt", lanes: [first.lanes[0], second.lanes[0]] }
      : first
  }
  if (thing?.kind === "mixer") return { ...thing, to: clockwise(thing.to) }
  if (thing) {
    const turned = clockwise(thing.to)
    return { ...thing, to: freeSide(EMPTY.things, cell, turned) }
  }
  const paint = lakeBeside(cell)
  if (!paint) return mixer(freeSide(things, cell, "right"))
  const shore = SIDES.find((side) => lakeAt(neighbour(cell, side) ?? cell))
  return pump(paint, freeSide(things, cell, opposite(shore ?? "left")))
}

export const click = (things: Things, cell: number): Things => {
  const thing = clicked(things, cell)
  return thing ? put(things, cell, thing) : things
}

export const clear = (things: Things, cell: number): Things =>
  things[cell] ? put(things, cell, null) : things
