import { Container, Graphics, GraphicsContext } from "pixi.js"
import {
  BELT_STEPS,
  feedsOf,
  type Blob,
  type Factory,
  type Lane,
} from "../sim/factory"
import { centreOf, opposite, type Side } from "../sim/ground"
import { paintOf } from "./paint"
import { createPool } from "./pool"
import { alongWay, angleOf } from "./way"

const BELT = 0x3a3b42
const RAIL = 0x5f6169
const ARROW = 0x686a73
const BLOB_RADIUS = 9.5

const drawTrack = (froms: readonly Side[], to: Side, isBridge: boolean) => {
  const track = new GraphicsContext()
  const layers = [
    ...(isBridge ? [{ width: 40, color: 0x000000, alpha: 0.18 }] : []),
    { width: 34, color: RAIL },
    { width: 27, color: BELT },
  ]
  for (const layer of layers) {
    for (const from of froms) {
      const start = alongWay(from, to, -0.02)
      const end = alongWay(from, to, 1)
      track
        .moveTo(start.x, start.y)
        .quadraticCurveTo(0, 0, end.x, end.y)
        .stroke(layer)
    }
  }
  return track
}

const tracks = new Map<string, GraphicsContext>()
const trackOf = (froms: readonly Side[], to: Side, isBridge: boolean) => {
  const key = `${froms.join()}>${to}${isBridge ? "!" : ""}`
  const track = tracks.get(key) ?? drawTrack(froms, to, isBridge)
  tracks.set(key, track)
  return track
}

const arrow = new GraphicsContext()
  .poly([-3.5, -7, 3.5, 0, -3.5, 7], false)
  .stroke({ width: 3, color: ARROW, cap: "round", join: "round" })

/** Of white and greys, so that it takes on any colour it is tinted with. */
export const blobLook = new GraphicsContext()
  .circle(0, 0, BLOB_RADIUS)
  .fill(0xb9b9b9)
  .circle(-0.6, -1, BLOB_RADIUS - 1.6)
  .fill(0xffffff)

const blobShine = new GraphicsContext()
  .ellipse(-3, -4.2, 3, 1.9)
  .fill({ color: 0xffffff, alpha: 0.75 })

/** The belts of one level: those that cross go on a second one, over the first. */
const createLevel = (isBridge: boolean) => {
  const level = new Container()
  const layers = [0, 1, 2, 3].map(() => new Container())
  const [trackLayer, arrowLayer, blobLayer, shineLayer] = layers
  level.addChild(...layers)
  const trackPool = createPool(trackLayer, () => new Graphics())
  const arrowPool = createPool(arrowLayer, () => new Graphics(arrow))
  const blobPool = createPool(blobLayer, () => new Graphics(blobLook))
  const shinePool = createPool(shineLayer, () => new Graphics(blobShine))

  const drawBlob = (blob: Blob, to: Side, cell: number, alpha: number) => {
    const at = blob.isMoving ? blob.at - 1 + alpha : blob.at
    const { x, y } = alongWay(blob.from, to, at / BELT_STEPS)
    const middle = centreOf(cell)
    const look = blobPool.next()
    look.tint = paintOf(blob.colour)
    look.position.set(middle.x + x, middle.y + y)
    shinePool.next().position.copyFrom(look.position)
  }

  return {
    level,
    drawLane(
      cell: number,
      { to, blobs }: Lane,
      froms: readonly Side[],
      time: number,
      alpha: number,
    ) {
      const middle = centreOf(cell)
      const track = trackPool.next()
      track.context = trackOf(froms, to, isBridge)
      track.position.copyFrom(middle)

      const share = (time / BELT_STEPS) % 1
      const { x, y } = alongWay(froms[0], to, share)
      const mark = arrowPool.next()
      mark.position.set(middle.x + x, middle.y + y)
      mark.rotation = angleOf(share < 0.5 ? opposite(froms[0]) : to)
      for (const blob of blobs) drawBlob(blob, to, cell, alpha)
    },
    finish() {
      for (const pool of [trackPool, arrowPool, blobPool, shinePool]) {
        pool.finish()
      }
    },
  }
}

export const createBelts = () => {
  const belts = new Container()
  const under = createLevel(false)
  const over = createLevel(true)
  belts.addChild(under.level, over.level)
  return {
    belts,
    draw({ things }: Factory, time: number, alpha: number) {
      things.forEach((thing, cell) => {
        if (thing?.kind !== "belt") return
        const [first, second] = thing.lanes
        const feeds = second
          ? []
          : feedsOf(things, cell).filter((side) => side !== first.to)
        const froms = feeds.length === 0 ? [opposite(first.to)] : feeds
        under.drawLane(cell, first, froms, time, alpha)
        if (second) {
          over.drawLane(cell, second, [opposite(second.to)], time, alpha)
        }
      })
      under.finish()
      over.finish()
    },
  }
}
