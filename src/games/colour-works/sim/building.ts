import {
  EMPTY,
  hasWay,
  isTaken,
  laneFrom,
  mixer,
  pump,
  type Lane,
  type Mixer,
  type Thing,
  type Things,
} from "./factory"
import {
  centreOf,
  clockwise,
  isLand,
  lakeAt,
  lakeBeside,
  neighbour,
  opposite,
  SIDES,
  type Side,
} from "./ground"
import { freeSide } from "./turning"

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
    return {
      ...thing,
      to: freeSide(things, cell, clockwise(thing.to)),
      fork: null,
    }
  }
  if (thing) {
    const turned = clockwise(thing.to)
    return { ...thing, to: freeSide(EMPTY.things, cell, turned), fork: null }
  }
  const paint = lakeBeside(cell)
  const to = freeSide(things, cell, "right")
  return paint ? pump(paint, to) : mixer(to)
}

export const click = (things: Things, cell: number): Things => {
  const spot = spotFor(things, cell)
  return spot === null ? things : things.with(spot, clicked(things, spot))
}

/** The ways out of a thing. A belt has one or two for each of its lanes. */
const exitsOf = (thing: Thing | null): readonly Side[] => {
  if (!thing) return []
  const lanes = thing.kind === "belt" ? thing.lanes : [thing]
  return SIDES.filter((side) => lanes.some((lane) => hasWay(lane, side)))
}

/** The lanes and mixers that get paint by what is new since then. */
const fedByNew = (things: Things, before: Things) => {
  const found = new Set<Lane | Mixer>()
  const isNew = (cell: number) => (side: Side) =>
    things[cell]?.kind !== before[cell]?.kind ||
    !exitsOf(before[cell]).includes(side)
  const way = things.flatMap((thing, cell) =>
    exitsOf(thing)
      .filter(isNew(cell))
      .map((side) => ({ cell, side })),
  )
  // An array goes on to what is added to it on the way.
  for (const { cell, side } of way) {
    const ahead = neighbour(cell, side)
    const thing = ahead === null ? null : things[ahead]
    if (ahead === null || !thing || !isTaken(things, cell, side)) continue
    const fed = thing.kind === "belt" ? laneFrom(thing, opposite(side)) : thing
    if (!fed || ("kind" in fed && fed.kind === "pump") || found.has(fed))
      continue
    found.add(fed)
    way.push(
      ...SIDES.filter((out) => hasWay(fed, out)).map((out) => ({
        cell: ahead,
        side: out,
      })),
    )
  }
  return found
}

const isSameWay = (a: Lane, b: Lane) =>
  a.to === b.to && a.fork?.to === b.fork?.to

/** Whether two things lead the same ways, wherever their paint is. */
const isSameThing = (a: Thing | null, b: Thing | null): boolean =>
  a?.kind === "belt" && b?.kind === "belt"
    ? a.lanes.length === b.lanes.length &&
      a.lanes.every((lane, i) => isSameWay(lane, b.lanes[i]))
    : a?.kind === b?.kind && exitsOf(a).join() === exitsOf(b).join()

export const isSameFactory = (a: Things, b: Things): boolean =>
  a.every((thing, cell) => isSameThing(thing, b[cell]))

/**
 * Puts back what stood there before. The paint goes on, but for what is on the
 * way from the things that go now: they may have brought it.
 */
export const restore = (things: Things, before: Things): Things => {
  const fed = fedByNew(things, before)
  return before.map((old, cell) => {
    const now = things[cell]
    if (old?.kind === "belt" && now?.kind === "belt") {
      const laneOf = (lane: Lane) =>
        now.lanes.find((each) => isSameWay(each, lane) && !fed.has(each)) ??
        lane
      const [first, second] = old.lanes
      return {
        ...old,
        lanes: second ? [laneOf(first), laneOf(second)] : [laneOf(first)],
      }
    }
    const isFed = now?.kind === "mixer" && fed.has(now)
    return isSameThing(old, now) && !isFed ? now : old
  })
}
