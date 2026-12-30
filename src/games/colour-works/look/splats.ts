import { Container, Graphics } from "pixi.js"
import { isClose, type Colour } from "../sim/colour"
import type { Factory } from "../sim/factory"
import { inletOf } from "../sim/ground"
import { PARTS } from "../sim/picture"
import { ease, type Moment } from "./moment"
import { paintOf } from "./paint"
import { SHAPES, type PartId } from "./shapes"

/** Where the wrong paint hits a part, inside of its outline. */
const PLACES: Readonly<Record<PartId, readonly (readonly [number, number])[]>> =
  {
    sky: [
      [270, 150],
      [120, 90],
    ],
    leaves: [
      [100, 250],
      [160, 300],
    ],
    hill: [
      [130, 600],
      [300, 590],
    ],
    trunk: [
      [118, 430],
      [116, 500],
    ],
    walls: [
      [240, 490],
      [310, 480],
    ],
    roof: [
      [260, 380],
      [310, 390],
    ],
  }
/** How long one takes to run down and fade, in steps. */
const LAST = 90

const drawSplat = () => {
  const splat = new Graphics()
  for (const [x, y, size] of [
    [0, 0, 15],
    [-14, -7, 7],
    [15, -5, 8],
    [8, 13, 7],
    [-9, 12, 6],
    [-24, 4, 3],
    [22, -17, 3],
    [-4, -21, 4],
  ]) {
    splat.circle(x, y, size)
  }
  return splat.fill(0xffffff)
}
/** Two drops that run down from it. */
const drawRun = () =>
  new Graphics()
    .roundRect(-10, 0, 6, 40, 3)
    .roundRect(5, 0, 7, 58, 3.5)
    .fill(0xffffff)

/** Whether more of a wrong colour is about to come into a part. */
export const isWrongComing = ({ things }: Factory, part: number): boolean => {
  const before = things[inletOf(part) - 1]
  return (
    before?.kind === "belt" &&
    before.lanes.some(({ blobs }) =>
      blobs.some(({ colour }) => !isClose(colour, PARTS[part].wants)),
    )
  )
}

/** A wrong colour hits a part, runs down it, and is gone. */
export const createSplats = (id: PartId) => {
  const splats = new Container()
  const clip = SHAPES[id].outline(new Graphics()).fill(0xffffff)
  const look = new Container()
  const run = drawRun()
  look.addChild(run, drawSplat())
  splats.addChild(look, clip)
  look.mask = clip
  look.visible = false
  clip.visible = false
  let shown: Colour | null = null
  let count = 0
  let age = LAST
  let size = 0
  return {
    splats,
    draw(wrong: Colour | null, isMore: boolean, moment: Moment) {
      age += moment.elapsed
      const isNext = wrong !== shown || (isMore && age > LAST)
      if (wrong && isNext && age > LAST * 0.6) {
        const [x, y] = PLACES[id][count % 2]
        look.position.set(x, y)
        look.tint = paintOf(wrong)
        count += 1
        age = 0
        size = 0
      }
      shown = wrong
      look.visible = age < LAST
      clip.visible = look.visible
      size = ease(size, 1, 0.3, moment)
      look.scale.set(size)
      run.scale.y = Math.min(1, age / 50)
      look.alpha = Math.min(1, (LAST - age) / 30)
    },
  }
}
