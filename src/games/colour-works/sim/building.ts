import {
  belt,
  EMPTY,
  feedsOf,
  forked,
  GAP,
  hasWay,
  isTaken,
  mixer,
  pump,
  type Belt,
  type Blob,
  type Factory,
  type Lane,
  type Mixer,
  type Thing,
} from "./factory"
import {
  centreOf,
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
const aimBelt = (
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
  const isFree = !feedsOf(things, cell).includes(to)
  const isSplit = isFree && isTaken(things, cell, lane.to)
  return isSplit ? forked(aimed(lane.to), to) : aimed(to)
}

/** Whether a line came to a place along a belt that led there already. */
const isJoined = ({ path }: Drag, i: number, cameBy: Side): boolean => {
  // The place where it began was old if anything stood there when it left.
  const before = i === 1 ? path[1].wasLeft : i > 0 ? path[i - 1].was : null
  return before?.kind === "belt" && before.lanes.some((l) => hasWay(l, cameBy))
}

/** What a cell becomes when a line leaves it by a side. */
const aim = (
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
  if (thing.kind === "mixer") {
    if (hasWay(thing, to)) return thing
    const isFree = !feedsOf(things, cell).includes(to)
    const isSplit = isFree && isTaken(things, cell, thing.to)
    return isSplit ? forked(thing, to) : { ...thing, to, fork: null }
  }
  if (thing.kind === "pump") return { ...thing, to }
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
export const withoutExit = <Splitting extends Belt | Mixer>(
  thing: Splitting,
  side: Side,
): Splitting => {
  const exits: Pick<Lane, "to" | "fork"> =
    thing.kind === "belt" ? thing.lanes[0] : thing
  const { to, fork } = exits
  if (!fork || !hasWay(exits, side)) return thing
  const left = to === side ? fork.to : to
  if (thing.kind === "mixer") return { ...thing, to: left, fork: null }
  const [lane] = thing.lanes
  const blobs = lane.blobs.filter((blob) => blob.to !== side)
  return { ...thing, lanes: [leadBy({ ...lane, blobs }, left)] }
}

/** What a cell becomes when a line comes into it, going a certain way. */
const receive = (things: Things, cell: number, way: Side): Thing => {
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
    ? { ...whole, to: freeSide(things, cell, way, [opposite(way)]) }
    : whole
}

const lineFrom = (cell: number, hasMoved: boolean): Drag => ({
  path: [{ cell, was: null, wasLeft: null }],
  hasMoved,
})

/** A line can begin on land or in a lake, or right before an inlet. */
export const beginDrag = (cell: number): Drag | null => {
  const before = isInlet(cell) ? neighbour(cell, "left") : cell
  if (before === null) return null
  return isLand(before) || lakeAt(before) ? lineFrom(before, false) : null
}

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

/** Whether a line only follows what stood there already, from its beginning. */
const isOldLine = ({ things, drag: { path } }: Laid): boolean =>
  (path.length > 1 ? path[1].wasLeft : things[path[0].cell]) !== null &&
  path.slice(1).every(({ was }) => was !== null)

/** The way a line first came into a cell, if it is only going back over itself. */
const cameInBy = ({ path }: Drag, cell: number, last: Side): Side | null => {
  const i = path.findIndex((visit) => visit.cell === cell)
  const isBack = i >= 0 && path[i + 1]?.cell === neighbour(cell, opposite(last))
  return isBack ? wayOf({ path: path.slice(0, i + 1), hasMoved: true }) : last
}

/**
 * Whether a line that came into a cell can leave it by a side. If a belt of
 * another line stands there, it goes along with that or straight over it.
 */
const canLeave = (
  laid: Laid,
  cell: number,
  lastWay: Side | null,
  side: Side,
): boolean => {
  const { things, drag } = laid
  const cameBy = lastWay && cameInBy(drag, cell, lastWay)
  if (!cameBy || side === opposite(cameBy) || isOldLine(laid)) return true
  const i = drag.path.findIndex((visit) => visit.cell === cell)
  const thing = i < 0 ? things[cell] : drag.path[i].was
  // It ends in a mixer that is at work, and doesn't drag its paint along.
  if (thing?.kind === "mixer") {
    return hasWay(thing, side) || !isTaken(things, cell, thing.to)
  }
  if (thing?.kind !== "belt") return true
  if (thing.lanes.length > 1) return side === cameBy
  const [lane] = thing.lanes
  const { to } = lane
  if (hasWay(lane, side)) return true
  if (lane.fork) return false
  if (!isTaken(things, cell, to) || to === opposite(cameBy)) return true
  // It is a corner if something else comes in where the line does, or leaves.
  const feeds = feedsOf(things, cell).filter(
    (feed) => i < 0 || feed !== opposite(cameBy),
  )
  const isStraight =
    !isJoined(drag, i, cameBy) && feeds.every((feed) => feed === opposite(to))
  return side === cameBy && isStraight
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
  return (
    ways.find(
      (side) => canGo(laid, from, side) && canLeave(laid, from, last, side),
    ) ?? null
  )
}

/**
 * The way from the beginning of a line on open land to a shore beside it, where
 * a pump can feed it: best of all right behind it.
 */
const wayToShore = ({ things, drag }: Laid, way: Side): Side | null => {
  const from = endOf(drag)
  if (drag.path.length > 1 || !isLand(from)) return null
  if (things[from] || lakeBeside(from)) return null
  const second = clockwise(way)
  return (
    [opposite(way), second, opposite(second), way].find((side) => {
      const shore = neighbour(from, side)
      if (shore === null || !isLand(shore) || !lakeBeside(shore)) return false
      const thing = things[shore]
      if (thing?.kind !== "pump") return !thing
      const next = neighbour(shore, thing.to)
      return next !== null && !things[next]
    }) ?? null
  )
}

const goOne = (laid: Laid, way: Side): Laid => {
  // It was surely meant to bring paint, so it begins with a pump.
  const toShore = wayToShore(laid, way)
  const shore = toShore && neighbour(endOf(laid.drag), toShore)
  if (toShore && shore !== null) {
    const begun = { things: laid.things, drag: lineFrom(shore, true) }
    return toShore === way ? begun : goOne(goOne(begun, opposite(toShore)), way)
  }
  const { things, drag } = laid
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
  const left = put(things, from, aim(laid, from, way, wayOf(drag)))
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
  const cameBy = wayOf(laid.drag)
  const ways = new Map<number, readonly Side[]>([[start, []]])
  // A map goes on to what is added to it on the way.
  for (const [cell, way] of ways) {
    if (cell === to) return way
    if (isInlet(cell)) continue
    for (const side of SIDES) {
      const next = neighbour(cell, side)
      if (next === null || ways.has(next) || !canGo(laid, cell, side)) continue
      if (!canLeave(laid, cell, way.at(-1) ?? cameBy, side)) continue
      ways.set(next, [...way, side])
    }
  }
  return []
}

/**
 * Whether a cell is right beside the end of a line, on another that it has come
 * into. It would be led into that from behind, which nobody means.
 */
const isNextOnLine = ({ things, drag }: Laid, cell: number): boolean =>
  drag.path[drag.path.length - 1].was?.kind === "belt" &&
  things[cell]?.kind === "belt" &&
  SIDES.some((side) => neighbour(endOf(drag), side) === cell)

/** Lays a line on to a cell, or as near to it as it can get. */
export const dragTo = (laid: Laid, cell: number): Laid => {
  let now = laid
  // Pulled back onto itself, it is only as long as to there.
  if (now.drag.path.some((visit) => visit.cell === cell)) {
    while (endOf(now.drag) !== cell)
      now = goOne(now, opposite(wayOf(now.drag)!))
    return now
  }
  for (;;) {
    const from = endOf(now.drag)
    if (from === cell) return now
    const way = wayTowards(now, cell)
    if (!way) {
      return isNextOnLine(now, cell)
        ? now
        : wayAround(now, cell).reduce(goOne, now)
    }
    now = goOne(now, way)
    if (endOf(now.drag) === from) return now
  }
}

/** Where a line that is being laid leads into another, so that it can wait. */
export const joinOf = (drag: Drag) => {
  const way = wayOf(drag)
  const last = drag.path[drag.path.length - 1]
  return way && last.was ? { cell: last.cell, side: opposite(way) } : null
}

/** The way to an inlet that a line stopped right before or beyond. */
const wayToInlet = ({ things, drag }: Laid): readonly Side[] | null => {
  const end = endOf(drag)
  for (const first of SIDES) {
    const next = neighbour(end, first)
    if (next === null || !isLand(next)) continue
    // It can go one back.
    if (things[next] && drag.path.at(-2)?.cell !== next) continue
    const second = SIDES.find((side) => isInlet(neighbour(next, side) ?? end))
    if (second) return [first, second]
  }
  return null
}

/**
 * A new line was laid backwards if it ends at a lake, where no paint can go, or
 * began right before an inlet, where none comes from. Null if it wasn't.
 */
const turnedAround = ({ things, drag }: Laid): Things | null => {
  const { path } = drag
  if (path.length < 2) return null
  const [first] = path
  const last = path[path.length - 1]
  const old = path[1].wasLeft
  const isOpen = path.slice(1, -1).every(({ was }) => was === null)
  if (!isOpen || things[first.cell]?.kind === "pump") return null
  const isAtLake = !last.was && lakeBeside(last.cell) !== null
  const besideInlet = SIDES.find((side) =>
    isInlet(neighbour(first.cell, side) ?? first.cell),
  )
  if (!isAtLake && (old || !besideInlet)) return null

  const back = path
    .slice(1)
    .map((_, i) => wayOf({ ...drag, path: path.slice(0, i + 2) }))
    .map((way) => opposite(way!))
  const start = old
    ? receive(things.with(first.cell, old), first.cell, back[0])
    : belt(besideInlet ?? back[0])
  return path.slice(1).reduce<Things>(
    (now, { cell, was }, i) => {
      const from = { things: now.with(cell, was), drag: lineFrom(cell, true) }
      return now.with(
        cell,
        cell === last.cell ? aim(from, cell, back[i], null) : belt(back[i]),
      )
    },
    things.with(first.cell, start),
  )
}

/** Turns the end of a line to a mixer or an inlet beside it, if it leads nowhere. */
export const endDrag = ({ things, drag }: Laid): Things => {
  const around = turnedAround({ things, drag })
  if (around) return around
  const cell = endOf(drag)
  const thing = things[cell]
  const way = wayOf(drag)
  if (!way || thing?.kind !== "belt" || thing.lanes.length > 1) return things
  const across = neighbour(cell, way)
  const isAtMixer =
    across !== null &&
    things[across]?.kind === "mixer" &&
    !hasWay(things[across], opposite(way))
  if (isAtMixer && canLeave({ things, drag }, cell, way, way)) {
    return put(things, cell, aimBelt(things, cell, thing, way, way))
  }
  const ahead = neighbour(cell, thing.lanes[0].to)
  if (ahead !== null && (things[ahead] || isInlet(ahead))) return things
  const side = SIDES.find((each) => {
    const beside = neighbour(cell, each)
    if (beside === null || each === opposite(way)) return false
    const next = things[beside]
    const isMixer = next?.kind === "mixer" && !hasWay(next, opposite(each))
    return isMixer || isInlet(beside)
  })
  if (side) return put(things, cell, aimBelt(things, cell, thing, side, null))
  const rest = wayToInlet({ things, drag })
  return rest ? rest.reduce(goOne, { things, drag }).things : things
}

/** Where a click on a cell builds: in a lake, that is on the nearest free shore. */
export const spotFor = (things: Things, cell: number): number | null => {
  const paint = lakeAt(cell)
  if (!paint) return isLand(cell) ? cell : null
  const { x, y } = centreOf(cell)
  const far = (shore: number) => {
    const place = centreOf(shore)
    return Math.hypot(place.x - x, place.y - y)
  }
  const shores = things.flatMap((thing, shore) =>
    !thing && isLand(shore) && lakeBeside(shore) === paint ? [shore] : [],
  )
  return shores.toSorted((a, b) => far(a) - far(b))[0] ?? null
}

/** What a click makes of a spot. */
export const clicked = (things: Things, cell: number): Thing => {
  const thing = things[cell]
  // Into a line that is there already, and on the way it went.
  if (thing?.kind === "belt") {
    const [{ to, fork }] = thing.lanes
    return { ...mixer(to), fork }
  }
  if (thing?.kind === "mixer") {
    return { ...thing, to: clockwise(thing.to), fork: null }
  }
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
  const spot = spotFor(things, cell)
  return spot === null ? things : put(things, spot, clicked(things, spot))
}

const exitsOf = (thing: Thing | null): string => {
  if (thing?.kind === "pump") return `pump ${thing.to}`
  const lanes = thing?.kind === "belt" ? thing.lanes : thing ? [thing] : []
  const ways = lanes.map(({ to, fork }) => `${to}/${fork?.to}`)
  return `${thing?.kind} ${ways.join()}`
}

/** The cells that paint goes through from some others on, without those. */
const downFrom = (things: Things, starts: readonly number[]) => {
  const found = new Set<number>()
  const way = [...starts]
  for (const cell of way) {
    const thing = things[cell]
    const exits = thing?.kind === "belt" ? thing.lanes : thing ? [thing] : []
    for (const side of SIDES) {
      const ahead = neighbour(cell, side)
      const isOut = exits.some((exit) =>
        "fork" in exit ? hasWay(exit, side) : exit.to === side,
      )
      if (!isOut || ahead === null || found.has(ahead)) continue
      if (!isTaken(things, cell, side)) continue
      found.add(ahead)
      way.push(ahead)
    }
  }
  return found
}

/**
 * Puts back what stood there before. The paint goes on, but for what is on the
 * way from the things that go now: they may have brought it.
 */
export const restore = (things: Things, before: Things): Things => {
  const isOther = (cell: number) =>
    exitsOf(before[cell]) !== exitsOf(things[cell])
  const gone = things.flatMap((_, cell) => (isOther(cell) ? [cell] : []))
  const touched = downFrom(things, gone)
  return before.map((thing, cell) =>
    isOther(cell) || touched.has(cell) ? thing : things[cell],
  )
}
