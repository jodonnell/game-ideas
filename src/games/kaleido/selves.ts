import { Container, Graphics } from "pixi.js"
import { angleOf, pointAt, type Point } from "./polar"
import { distance, ORBIT } from "./sim/circle"

/** A star, the only such shape on the screen. It is longest the way that it goes. */
const STAR = [0, -26, 9, -9, 34, 0, 9, 9, 0, 24, -9, 9, -34, 0, -9, -9]
const RIGHT_HALF = [0, -26, 9, -9, 34, 0, 9, 9, 0, 24]
const DARK = "#07060c"
/** How far away a reflection is still hidden a little by the player. */
const HIDES = 45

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
        // The player is the first one, and in front of the others.
        element.addChildAt(star, 0)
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

/** It is darker behind a self, so that it stands out from any glass. */
export const drawShades = (graphics: Graphics, stars: readonly Star[]) => {
  for (const { point } of stars) {
    graphics
      .circle(point.x, point.y, 42)
      .fill({ color: DARK, alpha: 0.35 })
      .circle(point.x, point.y, 32)
      .fill({ color: DARK, alpha: 0.45 })
  }
}

/**
 * A star of light opens around each new self, so that one is seen to come even where
 * the player is in front of it. `part` is how much of that is over.
 */
export const drawBirths = (
  graphics: Graphics,
  stars: readonly Star[],
  part: number,
) => {
  if (part >= 1) return
  const large = 1 + 2.6 * (1 - (1 - part) ** 3)
  for (const { angle, point } of stars) {
    const [cos, sin] = [large * Math.cos(angle), large * Math.sin(angle)]
    const points = STAR.map((each, i) =>
      i % 2
        ? point.y + STAR[i - 1] * sin + each * cos
        : point.x + each * cos - STAR[i + 1] * sin,
    )
    graphics.poly(points).stroke({
      width: 9 * (1 - part),
      color: "#8fe9ff",
      alpha: 1 - part,
      join: "round",
    })
  }
}

/** Shows which of the selves is steered. */
export const createMark = () =>
  new Graphics()
    .circle(0, 0, 41)
    .stroke({ width: 7, color: DARK, alpha: 0.7 })
    .circle(0, 0, 41)
    .stroke({ width: 3, color: "#c8f6ff" })

/**
 * A second ring closes around the player for a reflection that is as good as hidden by
 * them, so that one doesn't forget that there are two in one place.
 */
export const drawHidden = (
  graphics: Graphics,
  [player, ...others]: readonly Star[],
) => {
  for (const { point } of others) {
    const { x, y } = player.point
    const near = 1 - Math.hypot(point.x - x, point.y - y) / HIDES
    if (near <= 0) continue
    graphics
      .circle(x, y, 51 + 14 * (1 - near))
      .stroke({ width: 7, color: DARK, alpha: 0.7 * near })
      .circle(x, y, 51 + 14 * (1 - near))
      .stroke({ width: 3, color: "#c8f6ff", alpha: near })
  }
}

/**
 * A run can end with the player unharmed. So a band goes round the circle from them to
 * the reflection that was hit, and a ring like theirs closes around it: it was them,
 * too. `part` is how much of that is over.
 */
export const drawOneself = (
  graphics: Graphics,
  [from, to]: readonly [number, number],
  part: number,
) => {
  const start = angleOf(from)
  // The short way round
  const way = Math.atan2(
    Math.sin(angleOf(to) - start),
    Math.cos(angleOf(to) - start),
  )
  const first = pointAt(start, ORBIT)
  const grown = Math.min(1, part * 2)
  // On the screen, angles begin at the right and not at the top.
  const right = start - Math.PI / 2
  const line = () =>
    graphics
      .moveTo(first.x, first.y)
      .arc(0, 0, ORBIT, right, right + way * grown, way < 0)
  line().stroke({ width: 13, color: DARK, alpha: 0.7 })
  line().stroke({ width: 6, color: "#c8f6ff" })
  const closing = part * 2 - 1
  if (closing <= 0) return
  const { x, y } = pointAt(angleOf(to), ORBIT)
  graphics
    .circle(x, y, 41 + 50 * (1 - closing) ** 2)
    .stroke({ width: 7, color: DARK, alpha: 0.7 * closing })
    .circle(x, y, 41 + 50 * (1 - closing) ** 2)
    .stroke({ width: 3, color: "#c8f6ff", alpha: closing })
}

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
