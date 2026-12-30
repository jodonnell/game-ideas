import { Container, Graphics } from "pixi.js"
import { BEATS_PER_BAR } from "../sim/score"
import { stepAt } from "../sim/tempo"
import { WIDE_OPEN } from "./iris"
import { GROUND, RUNNER_X } from "./place"
import { clamp, mix, ramp, smooth } from "./shapes"

/** Where it is in the sky, and how large */
export const WINDOW = { x: 716, y: 172, radius: 156 }
/** At which step there was enough to be seen of the hall as it was: in bar 9 */
export const WINDOW_CLOSES = stepAt(8.6 * BEATS_PER_BAR)
/** What is in the middle of it: whoever runs there, and what comes at them */
const MIDDLE = { x: RUNNER_X + 190, y: GROUND - 158 }
const SMALL = 0.37
/** Where whoever runs is in it, once it is small */
export const WINDOW_RUNNER = {
  x: WINDOW.x + (RUNNER_X - MIDDLE.x) * SMALL,
  y: WINDOW.y + (GROUND - 90 - MIDDLE.y) * SMALL,
}

/** How long it takes until the hall is so small */
const SHRINKS = 64
/** How long before a hit it opens again, for how long after it, and how fast */
const BEFORE = 50
const AFTER = 80
const OPENS = 14

/**
 * A round window into the hall as it was, while the run is heard again: first
 * until the music has begun to grow, and then wherever something hit them.
 */
export const createWindow = (
  world: Container,
  /** At which steps it closes at first, and at which they were hit */
  closes: number,
  hits: readonly number[],
) => {
  const container = new Container()
  const hall = new Container()
  const hole = new Graphics().circle(0, 0, 100).fill(0xffffff)
  const ring = new Graphics()
  hall.addChild(world)
  hall.mask = hole
  container.addChild(hall, hole, ring)

  return {
    container,
    /** Whether anything is to be seen in it. `since` it is heard again */
    openAt(step: number, since: number) {
      const isFirst = since < SHRINKS || step < closes + OPENS
      return (
        isFirst || hits.some((at) => step > at - BEFORE && step < at + AFTER)
      )
    },
    /** Whether it still covers more than its place in the sky. */
    isShrinking: (since: number) => since < SHRINKS,
    /** `most` is how far it may be open, from 0 to 1. */
    draw(step: number, since: number, most = 1) {
      const share = smooth(ramp(since, 0, SHRINKS))
      const first = 1 - ramp(step, closes, closes + OPENS)
      const again = hits.map(
        (at) =>
          ramp(step, at - BEFORE, at - BEFORE + OPENS) *
          (1 - ramp(step, at + AFTER - OPENS, at + AFTER)),
      )
      const open = smooth(clamp(Math.max(first, ...again)))
      const radius = mix(WIDE_OPEN, WINDOW.radius, share ** 0.4) * open * most
      const size = mix(1, SMALL, share)
      const x = mix(MIDDLE.x, WINDOW.x, share)
      const y = mix(MIDDLE.y, WINDOW.y, share)
      hall.scale.set(size)
      hall.position.set(x - MIDDLE.x * size, y - MIDDLE.y * size)
      hole.position.set(x, y)
      hole.scale.set(radius / 100)
      ring
        .clear()
        .circle(x, y, radius + 5)
        .stroke({ width: 10, color: 0xf4ecd0 })
        .circle(x, y, radius + 26)
        .stroke({ width: 32, color: 0xf4ecd0, alpha: 0.1 })
    },
  }
}
