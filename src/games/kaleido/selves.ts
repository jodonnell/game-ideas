import { Container, Graphics } from "pixi.js"
import { angleOf, pointAt, type Point } from "./polar"
import { distance, ORBIT } from "./sim/circle"

/** A star, the only shape on the screen that curves in between its points. */
const STAR = [0, -32, 7, -8, 18, 0, 7, 8, 0, 26, -7, 8, -18, 0, -7, -8]
const RIGHT_HALF = [0, -32, 7, -8, 18, 0, 7, 8, 0, 26]
const DARK = "#07060c"

/** What a self looks like: a star of light, or only its outline if not yet real. */
const newStar = (isReal: boolean) =>
  isReal
    ? new Graphics()
        .poly(STAR)
        .stroke({ width: 10, color: DARK, join: "round" })
        .fill("#ffffff")
        .poly(RIGHT_HALF)
        .fill("#c8f6ff")
    : new Graphics()
        .poly(STAR)
        .stroke({ width: 8, color: DARK, join: "round" })
        .poly(STAR)
        .stroke({ width: 2.5, color: "#ffffff", join: "round" })

/** Where a star is: at its angle on the circle, or on the way there from a point. */
type Star = Readonly<{ angle: number; point: Point }>

export const onCircle = (place: number): Star => {
  const angle = angleOf(place)
  return { angle, point: pointAt(angle, ORBIT) }
}

/** On the straight way through the glass from one star to another, from 0 to 1. */
export const onTheWay = (from: Star, to: Star, part: number): Star => ({
  angle: to.angle,
  point: {
    x: from.point.x + (to.point.x - from.point.x) * part,
    y: from.point.y + (to.point.y - from.point.y) * part,
  },
})

/** As many stars as there are to show. */
export const createStars = (isReal: boolean) => {
  const element = new Container()
  const all: Graphics[] = []
  return {
    element,
    show(stars: readonly Star[]) {
      while (all.length < stars.length) {
        const star = newStar(isReal)
        all.push(star)
        element.addChild(star)
      }
      for (const [i, star] of all.entries()) {
        star.visible = i < stars.length
        if (!star.visible) continue
        const { angle, point } = stars[i]
        star.position.copyFrom(point)
        // Two selves in one place are a star with twice the points.
        const isDouble = stars
          .slice(0, i)
          .some(
            ({ point: { x, y } }) => Math.hypot(point.x - x, point.y - y) < 5,
          )
        star.rotation = angle + (isDouble ? Math.PI / 4 : 0)
      }
    },
  }
}

/** Shows which of the selves is steered. */
export const createMark = () =>
  new Graphics()
    .circle(0, 0, 34)
    .stroke({ width: 7, color: DARK, alpha: 0.7 })
    .circle(0, 0, 34)
    .stroke({ width: 3, color: "#c8f6ff" })

/** The way that each self has just come, thinner the longer ago. */
export const drawWakes = (
  graphics: Graphics,
  /** Where all selves were, step by step. The last is where they are. */
  wakes: readonly (readonly number[])[],
) => {
  for (let i = 1; i < wakes.length; i += 1) {
    const fresh = i / wakes.length
    for (const [self, place] of wakes[i].entries()) {
      const last = wakes[i - 1][self]
      if (distance(last, place) < 0.01) continue
      const from = pointAt(angleOf(last), ORBIT)
      const to = pointAt(angleOf(place), ORBIT)
      graphics
        .moveTo(from.x, from.y)
        .lineTo(to.x, to.y)
        .stroke({
          width: 12 * fresh,
          color: "#8fe9ff",
          alpha: fresh,
          cap: "round",
        })
    }
  }
}
