import type { Graphics } from "pixi.js"
import { cutAt, cutOnTheWay, isFromWithin, type Way } from "./cuts"
import { angleOf, pointAt } from "./polar"
import { ORBIT, SECTOR } from "./sim/circle"
import { covers, CUT, DEPTH, pointsAt, type Shape } from "./sim/shapes"
import { BAR_BEATS, beatAt, stageAt } from "./sim/stages"

const DARK = "#07060c"
/**
 * The facets of a stone: to the left and right, before and behind. The next row to come
 * is the one to look at. Those behind it are darker.
 */
const NEXT = ["#ffc452", "#ff9d28", "#ffb03c", "#ff7212"]
const LATER = ["#c45c12", "#ac4508", "#b8520d", "#952f02"]
/** Shapes fade in here, a little further out than the screen is high. */
const BEGINS = 480
/** Rows from within are seen so many beats before they arrive, as there is less room. */
const BEATS_WITHIN = 2.4
/** After a crack nothing else is there, so the first row from within shows sooner. */
const FIRST_BEATS_WITHIN = 3.4
/** Over this way they fade in. */
const GROWS = 70

type Drawing = Readonly<{
  /** In steps. It may be between two of them. */
  time: number
  /** Whether it is the one that ended the run. */
  hasHit: boolean
  /** Whether all come straight in, for who asked for less motion. */
  isCalm: boolean
  /** Whether no other row comes before it. */
  isNext: boolean
}>

type Row = Readonly<{
  from: number
  to: number
  /** Its points, from left to right: from 0 at `from`, to 1 at `to`. */
  front: readonly number[]
  back: readonly number[]
  /** How much of it is to be seen, from 0 to 1. */
  alpha: number
  facets: readonly string[]
  isWithin: boolean
}>

/**
 * As it is seen in the circle, if that is a mirror. What is near to it is as near on
 * the other side, so it hits in the same steps.
 */
const inverse = (radius: number) => ORBIT ** 2 / radius

const drawStone = (
  graphics: Graphics,
  angle: number,
  row: Row,
  { hasHit }: Drawing,
) => {
  const half = angleOf(SECTOR) / 2
  const { from, to, front, back, alpha, facets } = row
  const last = front.length - 1
  const at = (i: number, along: number) => {
    const radius = from + (to - from) * along
    return pointAt(
      angle + ((2 * i) / last - 1) * half,
      row.isWithin ? inverse(radius) : radius,
    )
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

export const smooth = (part: number) => {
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
  const { stage, beat } = beatAt(shape.arrives)
  const isWithin = isFromWithin(stage, beat)
  const { speed, beatSteps } = stageAt(stage)
  const ahead = beat === BAR_BEATS ? FIRST_BEATS_WITHIN : BEATS_WITHIN
  const begins = isWithin ? ORBIT + ahead * beatSteps * speed : BEGINS
  if (points > begins) return
  const cut = cutAt(stage)
  const far = points - ORBIT
  const way = drawing.isCalm ? "straight" : cut.way
  const stray = strayOf(way, far, shape.arrives, drawing.time)
  const from = points + stray.outwards
  // Far out, stones are longer, as they are wider there too. On the circle, they
  // are just what hits.
  const isPlain = 1 - smooth((far - PLAIN) / (STRAIGHT - PLAIN))
  const larger = Math.max(1, 1 + 0.5 * (points / ORBIT - 1))
  // Seen in the circle, they would get as much shorter as they are further in.
  const shorter = isWithin ? Math.max(1, points / ORBIT) ** 1.5 : 1
  const long = (DEPTH + (larger - 1) * 2 * CUT) * shorter
  const to = from + long * (cut.long + (1 - cut.long) * isPlain)
  const row = {
    from,
    to,
    ...cutOnTheWay(cut, isPlain),
    alpha: Math.min(1, (begins - points) / GROWS),
    facets: drawing.isNext ? NEXT : LATER,
    isWithin,
  }
  for (let i = 0; i < shape.stones; i += 1) {
    const aside = (i + 0.5 - shape.stones / 2) * SECTOR * stray.apart
    const angle = angleOf(shape.place + aside) + stray.around
    drawStone(graphics, angle, row, drawing)
  }
}

/** For how many steps before it arrives a row shows on the circle where it will hit. */
const AIMS = 45

/** How near it is to arriving, from 0 to 1. */
const nearness = ({ arrives }: Shape, time: number) =>
  Math.max(0, Math.min(1, 1 - (arrives - time) / AIMS))

/** Lights the parts of the circle that the next rows will hit, more as they near. */
export const drawTargets = (
  graphics: Graphics,
  next: readonly Shape[],
  time: number,
) => {
  for (const shape of next) {
    const near = nearness(shape, time)
    if (near === 0) continue
    const half = (shape.stones * SECTOR) / 2
    const from = angleOf(shape.place - half)
    const start = pointAt(from, ORBIT)
    graphics
      .moveTo(start.x, start.y)
      .arc(
        0,
        0,
        ORBIT,
        from - Math.PI / 2,
        angleOf(shape.place + half) - Math.PI / 2,
      )
      .stroke({
        width: 5 + 3 * near,
        color: NEXT[1],
        alpha: Math.min(1, 6 * near) * (0.6 + 0.4 * near),
      })
  }
}

/** Glows behind each self that stands where the next rows will hit. */
export const drawThreats = (
  graphics: Graphics,
  next: readonly Shape[],
  selves: readonly number[],
  time: number,
) => {
  for (const self of selves) {
    const near = Math.max(
      0,
      ...next
        .filter((shape) => covers(shape, self))
        .map((shape) => nearness(shape, time)),
    )
    if (near === 0) continue
    const { x, y } = pointAt(angleOf(self), ORBIT)
    graphics
      .circle(x, y, 36)
      .fill({ color: LATER[3], alpha: Math.min(1, 6 * near) * 0.9 })
      .circle(x, y, 22 + 6 * near)
      .fill({ color: NEXT[3], alpha: Math.min(1, 6 * near) })
  }
}
