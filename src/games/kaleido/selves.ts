import { Container, Graphics } from "pixi.js"
import { angleOf, pointAt } from "./polar"
import { distance, ORBIT } from "./sim/circle"

/** A star, the only shape on the screen that curves in between its points. */
const STAR = [0, -24, 5, -6, 13, 0, 5, 6, 0, 19, -5, 6, -13, 0, -5, -6]
const RIGHT_HALF = [0, -24, 5, -6, 13, 0, 5, 6, 0, 19]
const DARK = "#07060c"

/** What a self looks like: a star of light, or only its outline if not yet real. */
const newStar = (isReal: boolean) =>
  isReal
    ? new Graphics()
        .poly(STAR)
        .stroke({ width: 9, color: DARK, join: "round" })
        .fill("#ffffff")
        .poly(RIGHT_HALF)
        .fill("#c8f6ff")
    : new Graphics()
        .poly(STAR)
        .stroke({ width: 7, color: DARK, join: "round" })
        .poly(STAR)
        .stroke({ width: 2, color: "#ffffff", join: "round" })

/** As many stars as there are places to show them at. */
export const createStars = (isReal: boolean) => {
  const element = new Container()
  const stars: Graphics[] = []
  return {
    element,
    show(places: readonly number[]) {
      while (stars.length < places.length) {
        const star = newStar(isReal)
        stars.push(star)
        element.addChild(star)
      }
      for (const [i, star] of stars.entries()) {
        star.visible = i < places.length
        if (!star.visible) continue
        const angle = angleOf(places[i])
        star.position.copyFrom(pointAt(angle, ORBIT))
        // Two selves in one place are a star with twice the points.
        const isDouble = places
          .slice(0, i)
          .some((place) => distance(place, places[i]) < 0.5)
        star.rotation = angle + (isDouble ? Math.PI / 4 : 0)
      }
    },
  }
}

/** Shows which of the selves is steered. */
export const createMark = () =>
  new Graphics()
    .circle(0, 0, 25)
    .stroke({ width: 5, color: DARK, alpha: 0.7 })
    .circle(0, 0, 25)
    .stroke({ width: 2, color: "#c8f6ff" })

/** Light that goes from the player through the mirrors to their reflections. */
export const drawTies = (
  graphics: Graphics,
  [player, ...reflections]: readonly number[],
  { beat, alpha }: Readonly<{ beat: number; alpha: number }>,
) => {
  const from = pointAt(angleOf(player), ORBIT)
  const gone = beat % 1
  for (const place of reflections) {
    const to = pointAt(angleOf(place), ORBIT)
    graphics
      .moveTo(from.x, from.y)
      .lineTo(to.x, to.y)
      .stroke({ width: 2, color: "#c8f6ff", alpha: alpha * 0.45 })
      .circle(
        from.x + (to.x - from.x) * gone,
        from.y + (to.y - from.y) * gone,
        4,
      )
      .fill({ color: "#ffffff", alpha })
  }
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
          width: 9 * fresh,
          color: "#8fe9ff",
          alpha: fresh,
          cap: "round",
        })
    }
  }
}
