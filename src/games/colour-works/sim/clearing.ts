import { withoutExit } from "./turning"
import {
  belt,
  feedsOf,
  forked,
  hasWay,
  isTaken,
  laneFrom,
  reached,
  type Belt,
  type Lane,
  type Things,
} from "./factory"
import { neighbour, opposite, SIDES, type Side } from "./ground"

/** Mends what led into a cell that is empty now. */
const mendAround = (things: Things, cell: number): Things =>
  SIDES.reduce((now, side) => {
    const beside = neighbour(cell, side)
    const thing = beside === null ? null : now[beside]
    if (beside === null || !thing) return now
    if (isTaken(now, beside, opposite(side))) return now
    const mended = withoutExit(thing, opposite(side))
    return mended === thing ? now : now.with(beside, mended)
  }, things)

const empty = (things: Things, cell: number): Things =>
  mendAround(things.with(cell, null), cell)

const withoutLane = (things: Things, cell: number, to: Side): Things => {
  const thing = things[cell]
  const rest =
    thing?.kind === "belt" ? thing.lanes.filter((lane) => lane.to !== to) : []
  const left: Belt | null =
    rest.length === 1 ? { kind: "belt", lanes: [rest[0]] } : null
  return mendAround(things.with(cell, left), cell)
}

/** Clears a cell that is swept over. Of belts that cross, only the one along. */
export const clear = (things: Things, cell: number, way: Side): Things => {
  const thing = things[cell]
  if (!thing) return things
  const along =
    thing.kind === "belt" && thing.lanes.length > 1
      ? thing.lanes.find(({ to }) => to === way || to === opposite(way))
      : undefined
  return along ? withoutLane(things, cell, along.to) : empty(things, cell)
}

/** The sides that feed a lane. */
const feedsOfLane = (things: Things, cell: number, lane: Lane) =>
  feedsOf(things, cell).filter(
    (side) =>
      things[cell]?.kind === "belt" && laneFrom(things[cell], side) === lane,
  )

/** Clears a machine, or a whole line, as far as nothing else joins it. */
export const clearLine = (things: Things, start: number): Things => {
  const clicked = things[start]
  if (!clicked) return things
  if (clicked.kind !== "belt") {
    const isInLine =
      clicked.kind === "mixer" &&
      feedsOf(things, start).length === 1 &&
      isTaken(things, start, clicked.to)
    if (!isInLine) return empty(things, start)
    // The belt again that it was put on.
    const { to, fork } = clicked
    const left = fork ? forked(belt(to), fork.to) : belt(to)
    return things.with(start, left)
  }
  const wet = reached(things)
  const first =
    clicked.lanes.findLast((lane) => !wet.has(lane)) ??
    clicked.lanes[clicked.lanes.length - 1]
  const line = new Map([[first, start]])

  let [lane, cell] = [first, start]
  while (!lane.fork) {
    const ahead = neighbour(cell, lane.to)
    const thing = ahead === null ? null : things[ahead]
    if (ahead === null || thing?.kind !== "belt") break
    const next = laneFrom(thing, opposite(lane.to))
    if (!next || next.fork || line.has(next)) break
    if (feedsOfLane(things, ahead, next).length > 1) break
    line.set(next, ahead)
    ;[lane, cell] = [next, ahead]
  }

  let source: number | null = null
  ;[lane, cell] = [first, start]
  for (;;) {
    const feeds = feedsOfLane(things, cell, lane)
    const behind = feeds.length === 1 ? neighbour(cell, feeds[0]) : null
    const thing = behind === null ? null : things[behind]
    if (behind === null || !thing) break
    if (thing.kind === "pump" && !thing.fork) source = behind
    if (thing.kind !== "belt") break
    const before = thing.lanes.find(({ to }) => to === opposite(feeds[0]))
    if (!before || before.fork || line.has(before)) break
    line.set(before, behind)
    ;[lane, cell] = [before, behind]
  }

  const cleared = [...line].reduce(
    (now, [{ to }, place]) => withoutLane(now, place, to),
    things,
  )
  return source === null ? cleared : empty(cleared, source)
}

/** The belts that go when a line is cleared from a cell on. */
export const lineOf = (things: Things, start: number): ReadonlySet<Lane> => {
  const cleared = clearLine(things, start)
  const lanesOf = (thing: Things[number]) =>
    thing?.kind === "belt" ? thing.lanes : []
  const gone = things.flatMap((thing, cell) => {
    const left = lanesOf(cleared[cell])
    return lanesOf(thing).filter(({ to }) =>
      left.every((lane) => !hasWay(lane, to)),
    )
  })
  return new Set(gone)
}
