import { Color, type Graphics } from "pixi.js"
import { cutAt, cutOnTheWay, type Way } from "./cuts"
import { angleOf, pointAt } from "./polar"
import { ORBIT, SECTOR } from "./sim/circle"
import { CUT, DEPTH, pointsAt, type Shape } from "./sim/shapes"
import { beatAt, stageAt } from "./sim/stages"

const DARK = "#07060c"
/** The facets of a stone: to the left and right, before and behind. */
const NEAR = ["#ffc452", "#ff9d28", "#ffb03c", "#ff7212"]
const FAR = ["#dc6c16", "#c4500a", "#d05e10", "#a43604"]
/** The next row to come is the one to look at. Those behind it are darker. */
const SHADES = 12
const FACETS = Array.from({ length: SHADES }, (_, shade) =>
  NEAR.map((near, i) => {
    const [from, to] = [new Color(near).toArray(), new Color(FAR[i]).toArray()]
    const part = shade / (SHADES - 1)
    return new Color(from.map((each, j) => each + (to[j] - each) * part))
  }),
)
/** In how many steps a row lights up, once the one before it has arrived. */
const LIGHTS_UP = 7
/** The facets of a row at a time: when it arrives, and when the one before did. */
const facetsOf = (arrives: number, before: number, time: number) => {
  const part = arrives <= time ? 1 : Math.max(0, (time - before) / LIGHTS_UP)
  return FACETS[Math.round((1 - Math.min(1, part)) * (SHADES - 1))]
}
/** Shapes fade in here, a little further out than the screen is high. */
const BEGINS = 480
const GROWN = 410
/** What can't hit any more shrinks away over this distance. */
const SHRINKS = 16

type Drawing = Readonly<{
  /** In steps. It may be between two of them. */
  time: number
  /** Whether it is the one that ended the run. */
  hasHit: boolean
  /** Whether all come straight in, for who asked for less motion. */
  isCalm: boolean
  /** When the row before it arrived, or arrives. */
  before: number
}>

type Row = Readonly<{
  from: number
  to: number
  /** Its points, from left to right: from 0 at `from`, to 1 at `to`. */
  front: readonly number[]
  back: readonly number[]
  /** How much of its size it still has, and how much of it is to be seen: 0 to 1. */
  grown: number
  alpha: number
  facets: readonly Color[]
}>

const drawStone = (
  graphics: Graphics,
  angle: number,
  { from, to, front, back, grown, alpha, facets }: Row,
  { hasHit }: Drawing,
) => {
  const half = angleOf(SECTOR) / 2
  const last = front.length - 1
  const at = (i: number, along: number) => {
    const radius = from + (to - from) * (0.5 + (along - 0.5) * grown)
    return pointAt(angle + ((2 * i) / last - 1) * half, radius)
  }
  const fronts = front.map((along, i) => at(i, along))
  const backs = back.map((along, i) => at(i, along))
  const hearts = front.map((along, i) => at(i, (along + back[i]) / 2))
  graphics.poly([...fronts, ...backs.toReversed()]).stroke({
    width: hasHit ? 13 : 8,
    color: hasHit ? "#ffffff" : DARK,
    alpha,
    join: "round",
  })
  for (let i = 0; i < last; i += 1) {
    // The light comes from the left. A side that faces it is a lighter one.
    const side = front[i] >= front[i + 1] ? 0 : 1
    graphics
      .poly([fronts[i], fronts[i + 1], hearts[i + 1], hearts[i]])
      .fill({ color: facets[side], alpha })
      .poly([hearts[i], hearts[i + 1], backs[i + 1], backs[i]])
      .fill({ color: facets[2 + side], alpha })
  }
}

/** Nearer to the circle than this, all come straight in, and are where they will hit. */
const STRAIGHT = 95
/** Nearer than this, they look like just what hits. */
const PLAIN = 25

const smooth = (part: number) => {
  const within = Math.max(0, Math.min(1, part))
  return within * within * (3 - 2 * within)
}

/** How far a row is from its true place, on its way in. */
const strayOf = (way: Way, far: number, arrives: number, time: number) => {
  const eased = smooth((far - STRAIGHT) / (BEGINS - ORBIT - STRAIGHT))
  const { stage, beat } = beatAt(arrives)
  const isOdd = Math.floor(beat) % 2 === 1
  const inBeat = beatAt(time).beat % 1
  const aBeat = stageAt(stage).speed * stageAt(stage).beatSteps
  return {
    around: {
      straight: 0,
      leaps: 0,
      opens: 0,
      swirls: 0.75 * eased,
      sways: (isOdd ? 0.6 : -0.6) * eased,
    }[way],
    // It nearly stands still between two beats.
    outwards:
      way === "leaps"
        ? ((-0.9 * aBeat) / (2 * Math.PI)) *
          Math.sin(2 * Math.PI * inBeat) *
          smooth((far - STRAIGHT) / 60)
        : 0,
    apart: way === "opens" ? 1 - 0.4 * eased : 1,
  }
}

/** Draws a shape as a row of cut stones. */
export const drawShape = (
  graphics: Graphics,
  shape: Shape,
  drawing: Drawing,
) => {
  const points = pointsAt(shape, drawing.time)
  if (points > BEGINS) return
  const cut = cutAt(beatAt(shape.arrives).stage)
  const far = points - ORBIT
  const way = drawing.isCalm ? "straight" : cut.way
  const stray = strayOf(way, far, shape.arrives, drawing.time)
  const from = points + stray.outwards
  // Far out, stones are longer, as they are wider there too. On the circle, they
  // are just what hits.
  const isPlain = 1 - smooth((far - PLAIN) / (STRAIGHT - PLAIN))
  const larger = Math.max(1, 1 + 0.5 * (points / ORBIT - 1))
  const long = DEPTH + (larger - 1) * 2 * CUT
  const to = from + long * (cut.long + (1 - cut.long) * isPlain)
  const grown = Math.min(1, 1 - (ORBIT - 8 - to) / SHRINKS)
  if (grown <= 0.02) return
  const row = {
    from,
    to,
    ...cutOnTheWay(cut, isPlain),
    grown,
    alpha: Math.min(1, (BEGINS - points) / (BEGINS - GROWN)),
    facets: facetsOf(shape.arrives, drawing.before, drawing.time),
  }
  for (let i = 0; i < shape.stones; i += 1) {
    const aside = (i + 0.5 - shape.stones / 2) * SECTOR * stray.apart
    const angle = angleOf(shape.place + aside) + stray.around
    drawStone(graphics, angle, row, drawing)
  }
}

/** For how many steps before it arrives a row shows on the circle where it will hit. */
const AIMS = 34

/** Lights the parts of the circle that the next stones will hit, more as they near. */
export const drawTargets = (
  graphics: Graphics,
  shapes: readonly Shape[],
  time: number,
) => {
  for (const { place, stones, arrives } of shapes) {
    const near = 1 - (arrives - time) / AIMS
    if (near <= 0 || near > 1) continue
    const half = (stones * SECTOR) / 2
    const [from, to] = [angleOf(place - half), angleOf(place + half)]
    const start = pointAt(from, ORBIT)
    graphics
      .moveTo(start.x, start.y)
      .arc(0, 0, ORBIT, from - Math.PI / 2, to - Math.PI / 2)
      .stroke({ width: 3 + 4 * near, color: NEAR[1], alpha: 0.35 + 0.6 * near })
  }
}
