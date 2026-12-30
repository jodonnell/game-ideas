import { Container, Graphics, GraphicsContext } from "pixi.js"
import {
  BELT_STEPS,
  feedsOf,
  isTaken,
  type Blob,
  type Factory,
  type Lane,
  type Thing,
  type Things,
} from "../sim/factory"
import {
  CELL,
  centreOf,
  neighbour,
  opposite,
  wayTo,
  type Side,
} from "../sim/ground"
import { callSize, emptyDrop } from "./drop"
import { markOf } from "./marks"
import { paintOf } from "./paint"
import { createPool } from "./pool"
import { alongSplit, alongWay, angleOf } from "./way"

const BELT = 0x3f414a
const DRY = 0x9b9ca1
const RAIL = 0xd6d2c8
const BRIDGE_RAIL = 0xf4f1ea
const ARROW = 0x7a7d88
const BLOB_RADIUS = 9.2
/** Of how many pieces a corner is drawn. */
const SMOOTH = 10

/** Paint never gets to a belt that is dry. */
type Kind = "low" | "bridge" | "dry" | "marked"

const drawTrack = (
  froms: readonly Side[],
  tos: readonly Side[],
  kind: Kind,
) => {
  const alongIt = tos.length > 1 ? alongSplit : alongWay
  const isOver = kind === "bridge"
  const track = new GraphicsContext()
  const layers =
    kind === "marked"
      ? [{ width: 39, color: 0xffffff }]
      : [
          ...(isOver ? [{ width: 38, color: 0x000000, alpha: 0.18 }] : []),
          { width: 30, color: isOver ? BRIDGE_RAIL : RAIL },
          { width: 24, color: kind === "dry" ? DRY : BELT },
        ]
  for (const layer of layers) {
    for (const [from, to] of froms.flatMap((from) =>
      tos.map((to) => [from, to] as const),
    )) {
      for (let i = 0; i <= SMOOTH; i += 1) {
        // They overlap by a little, so that no seam is seen.
        const { x, y } = alongIt(from, to, (i / SMOOTH) * 1.04 - 0.02)
        if (i === 0) track.moveTo(x, y)
        else track.lineTo(x, y)
      }
      track.stroke({ ...layer, join: "round" })
    }
  }
  if (tos.length > 1 && kind !== "marked") track.circle(0, 0, 6).fill(ARROW)
  return track
}

const tracks = new Map<string, GraphicsContext>()
const trackOf = (froms: readonly Side[], tos: readonly Side[], kind: Kind) => {
  const key = `${froms.join()}>${tos.join()} ${kind}`
  const track = tracks.get(key) ?? drawTrack(froms, tos, kind)
  tracks.set(key, track)
  return track
}

const arrow = new GraphicsContext()
  .poly([-3.5, -7, 3.5, 0, -3.5, 7], false)
  .stroke({ width: 3, color: ARROW, cap: "round", join: "round" })

/** Rounds off a belt where nothing goes on from it. */
const endCaps = {
  wet: new GraphicsContext()
    .circle(0, 0, 15)
    .fill(RAIL)
    .circle(0, 0, 12)
    .fill(BELT),
  dry: new GraphicsContext()
    .circle(0, 0, 15)
    .fill(RAIL)
    .circle(0, 0, 12)
    .fill(DRY),
}

/** At the end of a belt whose paint has nowhere to go. */
const stop = new GraphicsContext()
  .poly([-4, -9, 5, 0, -4, 9], false)
  .stroke({ width: 5, color: 0xffffff, cap: "round", join: "round" })

/** Of white and greys, so that it takes on any colour it is tinted with. */
export const blobLook = new GraphicsContext()
  .circle(0, 0, BLOB_RADIUS)
  .fill(0xb9b9b9)
  .circle(-0.6, -1, BLOB_RADIUS - 1.6)
  .fill(0xffffff)

const isBridge = (thing: Thing | null) =>
  thing?.kind === "belt" && thing.lanes.length === 2

/** How near to a bridge a blob begins to go under it, as a share of a cell. */
const NEAR = BLOB_RADIUS / CELL

/** Whether a blob is under a bridge, if only by its edge. */
const isUnderBridge = (
  things: Things,
  cell: number,
  lane: Lane,
  { from, to }: Readonly<{ from: Side; to: Side }>,
  share: number,
): boolean => {
  const thing = things[cell]
  if (thing?.kind === "belt" && thing.lanes.length === 2) {
    return thing.lanes[0] === lane
  }
  const side = share > 1 - NEAR ? to : share < NEAR ? from : null
  const beside = side && neighbour(cell, side)
  const next = beside ? things[beside] : null
  if (!side || next?.kind !== "belt" || !isBridge(next)) return false
  const under = next.lanes[0].to
  return under === side || under === opposite(side)
}

/** Tracks with arrows that run along them. */
const createTracks = () => {
  const layer = new Container()
  const trackLayer = new Container()
  const arrowLayer = new Container()
  layer.addChild(trackLayer, arrowLayer)
  const tracks = createPool(trackLayer, () => new Graphics())
  const arrows = createPool(arrowLayer, () => new Graphics(arrow))
  return {
    layer,
    draw(
      cell: number,
      froms: readonly Side[],
      tos: readonly Side[],
      kind: Kind,
      time: number,
      grown: number,
    ) {
      const middle = centreOf(cell)
      const track = tracks.next()
      track.context = trackOf(froms, tos, kind)
      track.position.copyFrom(middle)
      // A little more than its size on the way, so that it springs into place.
      track.scale.set(0.75 + 0.25 * grown + Math.sin(grown * Math.PI) * 0.15)

      // One that is dry stands still.
      const share = kind === "dry" ? 0.5 : (time / BELT_STEPS) % 1
      for (const to of tos) {
        const { x, y, angle } =
          tos.length > 1
            ? alongSplit(froms[0], to, 0.5 + share / 2)
            : alongWay(froms[0], to, share)
        const mark = arrows.next()
        mark.position.set(middle.x + x, middle.y + y)
        mark.rotation = angle
      }
    },
    finish() {
      tracks.finish()
      arrows.finish()
    },
  }
}

const createBlobs = () => {
  const layer = new Container()
  const blobLayer = new Container()
  const markLayer = new Container()
  layer.addChild(blobLayer, markLayer)
  const blobs = createPool(blobLayer, () => new Graphics(blobLook))
  const marks = createPool(markLayer, () => new Graphics())
  return {
    layer,
    draw(cell: number, blob: Blob, { to: main, fork }: Lane, share: number) {
      const { colour, from } = blob
      const to = blob.to ?? main
      const { x, y } = (fork ? alongSplit : alongWay)(from, to, share)
      const middle = centreOf(cell)
      const look = blobs.next()
      look.tint = paintOf(colour)
      look.position.set(middle.x + x, middle.y + y)
      const mark = marks.next()
      mark.context = markOf(colour)
      mark.position.copyFrom(look.position)
    },
    finish() {
      blobs.finish()
      marks.finish()
    },
  }
}

/** In how many steps a new belt grows to its size. */
const GROW_STEPS = 8

export const createBelts = () => {
  /** When each belt was laid. */
  const laid = new Map<number, number>()
  const belts = new Container()
  const low = { tracks: createTracks(), blobs: createBlobs() }
  const high = { tracks: createTracks(), blobs: createBlobs() }
  const all = [low.tracks, low.blobs, high.tracks, high.blobs]
  const capLayer = new Container()
  const caps = createPool(capLayer, () => new Graphics())
  const stopLayer = new Container()
  const markLayer = new Container()
  const marks = createPool(markLayer, () => new Graphics())
  const stops = createPool(stopLayer, () => new Graphics(stop))
  const drops = createPool(stopLayer, () => new Graphics(emptyDrop))
  belts.addChild(
    markLayer,
    capLayer,
    ...all.map(({ layer }) => layer),
    stopLayer,
  )
  return {
    belts,
    draw(
      { things }: Factory,
      wet: ReadonlySet<Lane>,
      marked: ReadonlySet<Lane>,
      isOver: boolean,
      time: number,
      alpha: number,
    ) {
      things.forEach((thing, cell) => {
        if (thing?.kind !== "belt") {
          laid.delete(cell)
          return
        }
        const since = laid.get(cell) ?? time
        laid.set(cell, since)
        const grown = Math.min(1, (time - since) / GROW_STEPS)
        thing.lanes.forEach((lane, i) => {
          const { to, fork } = lane
          const tos = fork ? [to, fork.to] : [to]
          const feeds = isBridge(thing)
            ? []
            : feedsOf(things, cell).filter((side) => !tos.includes(side))
          // What fed it may be gone, and its paint still on the way.
          const left = lane.blobs.map(({ from }) => from)
          const sides = [...new Set([...feeds, ...left])]
          const froms = sides.length === 0 ? [opposite(to)] : sides
          const isStuck = lane.blobs[0]?.at === BELT_STEPS
          if (!isOver && isStuck && !isTaken(things, cell, to)) {
            const { x, y } = centreOf(cell)
            const far = CELL * 1.05 + Math.sin(time / 7) * 4
            const mark = stops.next()
            mark.position.set(x + wayTo(to).x * far, y + wayTo(to).y * far)
            mark.rotation = angleOf(to)
          }
          const level = i === 0 ? low : high
          const isDry = !wet.has(lane) && lane.blobs.length === 0
          const kind = isDry ? "dry" : i === 0 ? "low" : "bridge"
          level.tracks.draw(cell, froms, tos, kind, time, grown)
          if (marked.has(lane)) {
            const mark = marks.next()
            mark.context = trackOf(froms, tos, "marked")
            mark.position.copyFrom(centreOf(cell))
          }
          const ends = [
            ...(feeds.length === 0 && !isBridge(thing) ? froms : []),
            ...tos.filter((side) => !isTaken(things, cell, side)),
          ]
          for (const side of ends) {
            const { x, y } = centreOf(cell)
            const cap = caps.next()
            cap.context = isDry ? endCaps.dry : endCaps.wet
            const far = (CELL / 2) * grown
            cap.position.set(x + wayTo(side).x * far, y + wayTo(side).y * far)
          }
          if (!isOver && isDry && feeds.length === 0 && !isBridge(thing)) {
            const drop = drops.next()
            drop.position.copyFrom(centreOf(cell))
            drop.scale.set(callSize(time))
          }
          for (const blob of lane.blobs) {
            const at = blob.isMoving ? blob.at - 1 + alpha : blob.at
            const share = at / BELT_STEPS
            const { from } = blob
            const isLow = isUnderBridge(
              things,
              cell,
              lane,
              { from, to: blob.to ?? to },
              share,
            )
            const { blobs } = isLow ? low : high
            blobs.draw(cell, blob, lane, share)
          }
        })
      })
      for (const each of all) each.finish()
      marks.finish()
      stops.finish()
      drops.finish()
      caps.finish()
    },
  }
}
