import { EMPTY, hasWay, isTaken, mixer, pump, type Thing } from "./factory"
import {
  centreOf,
  clockwise,
  isLand,
  lakeAt,
  lakeBeside,
  neighbour,
  opposite,
  SIDES,
} from "./ground"
import { put, freeSide, type Things } from "./turning"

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
