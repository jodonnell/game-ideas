import { Container, Graphics } from "pixi.js"
import { BOSS } from "../sim/boss"
import { COLORS } from "./colors"

const TURN = Math.PI * 2
const CORNERS = 60
const PARTS = 8
/** How far each corner of a broken place is in from the rim. */
const BITE = [3, 14, 11, 13] as const

const cornerOf = (angle: number) =>
  ((Math.round((angle / TURN) * CORNERS) % CORNERS) + CORNERS) % CORNERS

/** The wheel itself. Bits of its rim come off for good. */
export const createStone = () => {
  const view = new Container()
  const disc = new Graphics()
  const furrows = new Graphics()
  // As a millstone is cut: a long furrow in each part, and shorter ones that
  // run into it.
  for (let i = 0; i < PARTS; i += 1) {
    const angle = (i / PARTS) * TURN
    const at = (out: number, turn: number) =>
      [Math.cos(angle + turn) * out, Math.sin(angle + turn) * out] as const
    for (const [from, to, turn] of [
      [34, 54, 0],
      [44, 54, 0.36],
    ] as const) {
      furrows
        .moveTo(...at(from, turn))
        .lineTo(...at(to, turn + 0.2))
        .stroke({ color: COLORS.stoneDark, width: 5, cap: "round" })
    }
  }
  view.addChild(disc, furrows)
  /** The same in white, to flash as it is hit. */
  const flash = new Graphics()
  const bites = Array.from({ length: CORNERS }, () => 0)

  const redraw = () => {
    const shape = (inwards: number) =>
      bites.map((bite, i) => {
        const angle = (i / CORNERS) * TURN
        const out = BOSS.reach - bite - inwards
        return { x: Math.cos(angle) * out, y: Math.sin(angle) * out }
      })
    disc
      .clear()
      .poly(shape(-4))
      .fill(COLORS.outline)
      .poly(shape(0))
      .fill(COLORS.stoneDark)
      .poly(shape(5))
      .fill(COLORS.stoneLight)
      .poly(shape(11))
      .fill(COLORS.stone)
    flash.clear().poly(shape(-4)).fill(COLORS.white)
  }
  /** Breaks a bit off, there or at the next place that is still whole. */
  const chip = (angle: number) => {
    const wanted = cornerOf(angle) - Math.floor(BITE.length / 2)
    for (let i = 0; i < CORNERS; i += 1) {
      const side = i % 2 === 0 ? i / 2 : -(i + 1) / 2
      const from = wanted + side + CORNERS
      const places = BITE.map((_, k) => (from + k) % CORNERS)
      if (places.some((place) => bites[place] > 0)) continue
      places.forEach((place, k) => {
        bites[place] = BITE[k]
      })
      redraw()
      return
    }
  }
  // Two old ones, so that one sees it turn from the beginning.
  chip(2.3)
  chip(5.1)

  return { view, flash, chip }
}
