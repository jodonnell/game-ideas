import { Container, Graphics } from "pixi.js"
import { PARTS } from "../sim/picture"
import type { Moment } from "./moment"
import { fade, paintOf } from "./paint"
import { HEIGHT, WIDTH } from "./shapes"

const GREEN = paintOf(PARTS[1].wants)
const STEM = fade(GREEN, 0x000000, 0.35)
/** Steps until a vine has grown to its whole length. */
const GROWING = 200
/** From one leaf to the next, along the frame. */
const STRIDE = 15

/** The middle of the frame, all the way around from the upper left corner. */
const EDGE = 6
const [WIDE, HIGH] = [WIDTH + 2 * EDGE, HEIGHT + 2 * EDGE]
const ROUND = 2 * (WIDE + HIGH)
const onFrame = (far: number) => {
  const at = ((far % ROUND) + ROUND) % ROUND
  if (at < WIDE) return { x: at, y: 0 }
  if (at < WIDE + HIGH) return { x: WIDE, y: at - WIDE }
  if (at < 2 * WIDE + HIGH) return { x: 2 * WIDE + HIGH - at, y: HIGH }
  return { x: 0, y: ROUND - at }
}
/** Where each vine begins, and the way it grows: together they cover it all. */
const VINES = [
  { from: 0, way: 1 },
  { from: 2 * WIDE + HIGH + HIGH * 0.6, way: 1 },
  { from: WIDE + HIGH, way: 1 },
  { from: 2 * WIDE + HIGH, way: 1 },
  { from: WIDE + HIGH * 0.5, way: 1 },
  { from: WIDE + HIGH * 0.5, way: -1 },
] as const

const createVine = (part: number) => {
  const vine = new Container()
  const { from, way } = VINES[part]
  const length = ROUND / VINES.length
  const stem = new Graphics()
  vine.addChild(stem)
  const sway = (far: number) => Math.sin(far / 13) * 4
  const at = (far: number) => {
    const here = onFrame(from + way * far)
    const ahead = onFrame(from + way * (far + 1))
    const [x, y] = [ahead.x - here.x, ahead.y - here.y]
    return {
      x: here.x - y * sway(far),
      y: here.y + x * sway(far),
      angle: Math.atan2(y, x),
    }
  }
  const leaves = Array.from({ length: Math.floor(length / STRIDE) }, (_, i) => {
    const far = (i + 0.5) * STRIDE
    const { x, y, angle } = at(far)
    const isFlower = i % 4 === 2
    const leaf = new Graphics()
    if (isFlower) {
      for (let petal = 0; petal < 5; petal += 1) {
        const turn = (petal / 5) * 2 * Math.PI
        leaf.circle(Math.cos(turn) * 4.6, Math.sin(turn) * 4.6, 3.7)
      }
      leaf.fill(0xffffff)
    } else {
      leaf
        .moveTo(0, 0)
        .quadraticCurveTo(7, -7, 16, 0)
        .quadraticCurveTo(7, 7, 0, 0)
        .fill(i % 2 === 0 ? GREEN : fade(GREEN, 0xffffff, 0.2))
      leaf.rotation = angle + (i % 2 === 0 ? 0.9 : -0.9)
    }
    const heart = new Graphics().circle(0, 0, 2.6).fill(0xfff3c4)
    heart.visible = isFlower
    const bud = new Container()
    bud.addChild(leaf, heart)
    bud.position.set(x, y)
    vine.addChild(bud)
    return { bud, leaf, isFlower, far }
  })
  let grown = 0
  return {
    vine,
    draw({ ages, paints }: Moment) {
      const age = ages[part]
      vine.visible = age !== null
      const share = Math.min(1, (age ?? 0) / GROWING)
      const reach = (1 - (1 - share) ** 2) * length
      if (age === null || grown === length) return
      grown = reach
      stem.clear()
      for (let far = 0; far <= reach; far += 5) {
        const { x, y } = at(far)
        if (far === 0) stem.moveTo(x, y)
        else stem.lineTo(x, y)
      }
      stem.stroke({ width: 3, color: STEM, cap: "round", join: "round" })
      for (const { bud, leaf, isFlower, far } of leaves) {
        const open = Math.max(0, Math.min(1, (reach - far) / 30))
        bud.visible = open > 0
        bud.scale.set(open + Math.sin(open * Math.PI) * 0.4)
        if (isFlower) leaf.tint = paints[part]
      }
    },
  }
}

/** Each finished part lets a vine grow along the frame, which blooms in its paint. */
export const createVines = () => {
  const vines = new Container()
  vines.position.set(-EDGE, -EDGE)
  const all = PARTS.map((_, part) => createVine(part))
  vines.addChild(...all.map(({ vine }) => vine))
  return {
    vines,
    draw(moment: Moment) {
      for (const each of all) each.draw(moment)
    },
  }
}
