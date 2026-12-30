import { Container, Graphics } from "pixi.js"
import { angleOf, pointAt } from "./polar"
import { ORBIT } from "./sim/circle"

/** A star, the only shape on the screen that curves in between its points. */
const STAR = [
  0, -21, 5.5, -5.5, 14, 0, 5.5, 5.5, 0, 17, -5.5, 5.5, -14, 0, -5.5, -5.5,
]
const RIGHT_HALF = [0, -21, 5.5, -5.5, 14, 0, 5.5, 5.5, 0, 17]

/** What a self looks like: a star of light, or only its outline if not yet real. */
const newStar = (isReal: boolean) =>
  isReal
    ? new Graphics()
        .poly(STAR)
        .stroke({ width: 9, color: "#07060c", join: "round" })
        .fill("#ffffff")
        .poly(RIGHT_HALF)
        .fill("#c8f6ff")
    : new Graphics()
        .poly(STAR)
        .stroke({ width: 7, color: "#07060c", join: "round" })
        .poly(STAR)
        .stroke({ width: 2, color: "#ffffff", join: "round" })

/** As many stars as there are places to show them at. */
export const createStars = (isReal: boolean) => {
  const element = new Container()
  const stars: Graphics[] = []
  return {
    element,
    show(places: readonly number[], scale = 1) {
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
        star.rotation = angle
        star.scale.set(scale)
      }
    },
  }
}
