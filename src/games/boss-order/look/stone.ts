import { Container, Graphics } from "pixi.js"
import { BOSS } from "../sim/boss"
import { COLORS } from "./colors"

const TURN = Math.PI * 2
/** How large the boss is drawn, before it is grown to its real size. */
export const DRAWN = 70
export const GROWN = BOSS.reach / DRAWN
const CORNERS = 60
const PARTS = 8
/** How far each corner of a broken place is in from the rim. */
const BITE = {
  small: [13, 10],
  large: [8, 18, 21, 18, 20, 7],
} as const

const cornerOf = (angle: number) =>
  ((Math.round((angle / TURN) * CORNERS) % CORNERS) + CORNERS) % CORNERS

/** It stands on this part of its rim, which stays whole. */
const FOOT = { from: 11, to: 19 } as const
const isFoot = (corner: number) => corner >= FOOT.from && corner <= FOOT.to

/** The wheel itself. Bits of its rim come off for good. */
export const createStone = () => {
  const view = new Container()
  const disc = new Graphics()
  const furrows = new Graphics()
  view.addChild(disc, furrows)
  /** The same in white, to flash as it is hit. */
  const flash = new Graphics()
  const bites = Array.from({ length: CORNERS }, () => 0)

  /** As a millstone is cut: long furrows, and shorter ones beside them. */
  const drawFurrows = () => {
    furrows.clear()
    for (let i = 0; i < 2 * PARTS; i += 1) {
      const angle = (i / 2 / PARTS) * TURN
      const isBroken = bites[cornerOf(angle + 0.2)] > 14
      const from = i % 2 === 0 ? 34 : 44
      const to = isBroken ? 44 : 54
      if (from === to) continue
      const at = (out: number, turn: number) =>
        [Math.cos(angle + turn) * out, Math.sin(angle + turn) * out] as const
      furrows.moveTo(...at(from, 0)).lineTo(...at(to, 0.2))
    }
    furrows.stroke({ color: COLORS.stoneDark, width: 5, cap: "round" })
  }

  const redraw = () => {
    drawFurrows()
    const shape = (inwards: number) =>
      bites.map((bite, i) => {
        const angle = (i / CORNERS) * TURN
        const out = DRAWN - bite - inwards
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
  /** Breaks a bit off, there or at the next place where there is room. */
  const chip = (angle: number, size: keyof typeof BITE) => {
    const bite = BITE[size]
    const wanted = cornerOf(angle) - Math.floor(bite.length / 2)
    for (let i = 0; i < CORNERS; i += 1) {
      const side = i % 2 === 0 ? i / 2 : -(i + 1) / 2
      const from = wanted + side + CORNERS
      const places = bite.map((_, k) => (from + k) % CORNERS)
      if (places.some((place) => bites[place] > 0 || isFoot(place))) continue
      places.forEach((place, k) => {
        bites[place] = bite[k]
      })
      redraw()
      return
    }
    if (size === "large") chip(angle, "small")
  }
  // Two old ones, so that one sees it turn from the beginning.
  chip(2.3, "small")
  chip(5.1, "small")

  return { view, flash, chip }
}
