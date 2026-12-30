import { Container, Graphics } from "pixi.js"
import { MOST_PARTS, partsOf } from "../sim/colour"
import { CELL, cellAt, centreOf, rowOf } from "../sim/ground"
import type { State } from "../sim/rules"
import { createMarked } from "./marked"
import { ease, type Moment } from "./moment"
import { paintOf } from "./paint"

const DARK = 0x33343a
const APART = 21

/** What is in the mixer that the player points at, in parts to be counted. */
export const createContents = () => {
  const contents = new Container()
  const back = new Graphics()
  const drops = Array.from({ length: MOST_PARTS }, createMarked)
  contents.addChild(back, ...drops.map(({ look }) => look))
  let out = 0
  let written = ""
  return {
    contents,
    draw({ cursor, factory, drag, sweep }: State, moment: Moment) {
      const cell = cellAt(cursor)
      const thing = cell === null || drag || sweep ? null : factory.things[cell]
      const mix = thing?.kind === "mixer" ? thing.colour : null
      out = ease(out, mix && moment.sinceEnd === null ? 1 : 0, 0.2, moment)
      contents.visible = out > 0.02
      contents.scale.set(out)
      if (cell === null || !mix) return
      const { x, y } = centreOf(cell)
      const side = rowOf(cell) < 2 ? 1 : -1
      contents.position.set(x, y + side * CELL * 1.4)
      const key = `${paintOf(mix)} ${side}`
      if (written === key) return
      written = key
      const parts = partsOf(mix)
      drops.forEach(({ look, show }, i) => {
        look.visible = i < parts.length
        if (i < parts.length) show(parts[i])
        look.x = (i - (parts.length - 1) / 2) * APART
      })
      const width = parts.length * APART + 12
      back
        .clear()
        .roundRect(-width / 2 - 3, -19, width + 6, 38, 19)
        .fill(DARK)
        .poly([-9, -side * 17, 9, -side * 17, 0, -side * 29])
        .fill(DARK)
        .roundRect(-width / 2, -16, width, 32, 16)
        .fill(0xf0ede6)
    },
  }
}
