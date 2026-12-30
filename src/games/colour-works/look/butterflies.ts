import { Container, Graphics, GraphicsContext } from "pixi.js"
import { centreOf, inletOf } from "../sim/ground"
import { PARTS } from "../sim/picture"
import type { Moment } from "./moment"
import { fade } from "./paint"

const wing = new GraphicsContext()
  .ellipse(5.5, -4, 5.5, 4.5)
  .ellipse(4.5, 3.5, 4, 3.5)
  .fill(0xffffff)
  .circle(6.5, -4, 1.8)
  .fill({ color: 0xffffff, alpha: 0.6 })
const body = new GraphicsContext().roundRect(-1, -6, 2, 12, 1).fill(0x33343a)

const createButterfly = (part: number) => {
  const butterfly = new Container()
  const wings = [new Graphics(wing), new Graphics(wing)]
  butterfly.addChild(...wings, new Graphics(body))
  const home = centreOf(inletOf(part))
  return {
    butterfly,
    draw({ ages, paints }: Moment) {
      const age = ages[part]
      butterfly.visible = age !== null
      if (age === null) return
      const seconds = age / 60
      // It leaves the picture, and then roams about in a way that never repeats.
      const free = Math.min(1, seconds / 4)
      const roam = (a: number, b: number) =>
        Math.sin(seconds * a + part * 2) * 0.6 +
        Math.sin(seconds * b + part) * 0.4
      const x = 420 + roam(0.21, 0.37) * 360
      const y = 340 + roam(0.29, 0.17) * 300
      const share = free * free * (3 - 2 * free)
      const before = butterfly.x
      butterfly.position.set(
        home.x + (x - home.x) * share,
        home.y + (y - home.y) * share + Math.sin(seconds * 6) * 4,
      )
      const lean = Math.max(-1, Math.min(1, (butterfly.x - before) * 0.8))
      butterfly.rotation += (lean * 0.6 - butterfly.rotation) * 0.08
      const flap = 0.35 + 0.65 * Math.abs(Math.sin(seconds * 11 + part))
      wings[0].scale.x = flap
      wings[1].scale.x = -flap
      for (const each of wings) each.tint = fade(paints[part], 0xffffff, 0.72)
    },
  }
}

/** One for each finished part, in its colour, out in the world. */
export const createButterflies = () => {
  const butterflies = new Container()
  const all = PARTS.map((_, part) => createButterfly(part))
  butterflies.addChild(...all.map(({ butterfly }) => butterfly))
  return {
    butterflies,
    draw(moment: Moment) {
      for (const each of all) each.draw(moment)
    },
  }
}
