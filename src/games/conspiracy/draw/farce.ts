import { Container, Graphics } from "pixi.js"
import { FARCE } from "../sim/rules"
import type { paletteAt } from "./palette"
import { createGiantHand, giantSkin } from "./giant"
import { FIELD_MIDDLE, GROUND, RUNNER_SIZE, RUNNER_X } from "./place"
import { drawHat, drawSpoon, type createRunner } from "./runner"
import { clamp, mix, overshoot, ramp, smooth } from "./shapes"

type Runner = ReturnType<typeof createRunner>

const { grabs, lifts, shakes, drops, lands, shows, flicks, closes, until } =
  FARCE
/** When they lie about what is left of the run, and sit up. */
const SITS = 40
/** Where the end of the spoon is, above the feet of who holds it. */
const SITTING = 34 + 80
const FAR = 1300
const HANGING = 114 + 80
/** How far up they are lifted. */
const LIFT = HANGING - SITTING + 62

/** How far they are swung to and fro by now, from -1 to 1. */
const shakeAt = (time: number) => {
  const since = shakes.findLast((at) => at <= time)
  if (since === undefined || time >= drops) return 0
  const turn = shakes.indexOf(since as never) % 2 === 0 ? 1 : -1
  return turn * Math.sin((Math.PI * (time - since)) / 16)
}

/**
 * Being caught: a hand as large as a house takes the spoon back, with two fingers, and
 * has some trouble with what still hangs on to it.
 */
export const createFarce = () => {
  const { graphics: hand, draw: drawHand } = createGiantHand()
  const spoon = new Graphics()
  const loose = new Graphics()
  const curtain = new Graphics()
  const front = new Container()
  front.addChild(spoon, hand, loose)
  drawSpoon(spoon, { x: 0, y: 0 }, -Math.PI / 2)
  spoon.scale.set(RUNNER_SIZE)

  return {
    front,
    curtain,
    /** Draws all of it so many steps after they were caught. */
    draw(time: number, runner: Runner, palette: ReturnType<typeof paletteAt>) {
      const { skin, shade } = giantSkin(palette)
      const lifted = smooth(ramp(time, lifts, lifts + 34))
      const swing = shakeAt(time)
      const rises = LIFT * lifted
      const up = (SITTING + rises) * RUNNER_SIZE
      const jolt = Math.abs(swing) * 24

      // Where its fingertips are
      const comes = smooth(ramp(time, 24, grabs - 4))
      const leaves = smooth(ramp(time, lands + 4, shows - 4))
      const returns = smooth(ramp(time, shows + 8, flicks - 6))
      const goes = smooth(ramp(time, flicks + 14, closes + 10))
      const isBack = time >= shows
      if (isBack) {
        hand.position.set(
          RUNNER_X - 118,
          mix(-260, GROUND - 92, returns - goes),
        )
        const pulls = ramp(time, flicks - 16, flicks - 4)
        const snaps = overshoot(ramp(time, flicks - 2, flicks + 5))
        const isOut = time >= flicks - 2
        drawHand(skin, shade, 0, isOut ? snaps : -0.12 * pulls)
        hand.rotation = 0
      } else {
        hand.position.set(
          RUNNER_X + 6 + swing * 60,
          mix(-260, GROUND - up - jolt, comes) - 640 * leaves,
        )
        const closed = ramp(time, grabs - 5, grabs)
        drawHand(skin, shade, 46 * (1 - closed), 0)
        hand.rotation = 0.12 * swing
      }
      const isHeld = time >= drops - 1
      spoon.visible = isHeld && !isBack
      spoon.position.set(hand.x, hand.y + 80 * RUNNER_SIZE)

      // Who still thinks that the spoon is theirs
      if (time < SITS) return
      const seconds = time
      loose.clear()
      if (time < lifts) {
        const sat = ramp(time, SITS, SITS + 8)
        runner.act("sits", seconds, {
          squash: 0.3 * Math.sin(Math.PI * sat),
          isHurt: time < grabs,
        })
      } else if (time < drops && rises < HANGING - SITTING) {
        // They still sit, but not on the ground.
        runner.act("sits", seconds, { height: rises })
      } else if (time < drops) {
        const height = rises - (HANGING - SITTING) + jolt / RUNNER_SIZE
        runner.act("hangs", seconds, {
          height,
          x: (swing * 60) / RUNNER_SIZE,
          spin: swing * -0.75 + 0.06 * Math.sin(time * 0.2),
          isHurt: time > shakes[0],
        })
      } else if (time < lands) {
        // For a moment, they hang on to nothing.
        const falls = ramp(time, drops + 6, lands) ** 2
        runner.act(
          "hangs",
          seconds * 1.8,
          { height: mix(62, 0, falls), isHurt: false },
          { holds: "nothing" },
        )
      } else if (time < shows - 6) {
        const flat = ramp(time, lands, lands + 3) * (1 - ramp(time, 206, 220))
        runner.act(
          "sits",
          seconds,
          { squash: 0.72 * flat, isHurt: true },
          { holds: "nothing" },
        )
      } else if (time < flicks) {
        const pops = ramp(time, shows - 6, shows + 6)
        runner.act(
          "shows",
          seconds,
          {
            height: 26 * Math.sin(Math.PI * pops),
            squash: -0.16 * Math.sin(Math.PI * pops),
          },
          { holds: "fork", isGlad: true },
        )
      } else {
        const flown = ramp(time, flicks, flicks + 20)
        runner.act(
          "tumbles",
          seconds,
          {
            x: 900 * flown,
            height: 330 * flown ** 0.8,
            spin: 5 * Math.PI * flown,
            isHurt: true,
          },
          { holds: "fork", hasHat: false },
        )
        runner.graphics.visible = flown < 1
        // Only the hat stays, and comes down like a leaf.
        const sinks = ramp(time, flicks, closes + 14)
        const sway = Math.sin(sinks * 9) * (1 - sinks)
        const at = {
          x: RUNNER_X + 34 * sway,
          y: mix(GROUND - 205, GROUND + 2, sinks),
        }
        loose.scale.set(RUNNER_SIZE)
        loose.position.set(at.x, at.y)
        loose.rotation = 0.5 * sway
        drawHat(loose, { x: 0, y: 0 }, -Math.PI / 2, { x: -30, y: -22 })
        // A star, far away, where they went
        const shines = ramp(time, flicks + 18, flicks + 36)
        if (shines > 0 && shines < 1) {
          const large = 26 * Math.sin(Math.PI * shines)
          const star: number[] = []
          for (let i = 0; i < 8; i += 1) {
            const far = i % 2 === 0 ? large : large * 0.22
            const angle = (i / 8) * 2 * Math.PI + shines
            star.push(
              (FIELD_MIDDLE.x * 1.62 - at.x) / RUNNER_SIZE +
                far * Math.cos(angle),
              (110 - at.y) / RUNNER_SIZE + far * Math.sin(angle),
            )
          }
          loose.rotation = 0
          loose.poly(star).fill(0xfff6d8)
        }
      }

      // The curtain waits for a moment, to look at what is left.
      curtain.clear()
      const first = smooth(ramp(time, closes - 2, closes + 22))
      const last = smooth(ramp(time, until - 26, until - 8))
      if (first > 0) {
        const radius = clamp(mix(mix(1150, 105, first), 0, last), 0, 1150)
        curtain
          // Larger than the hole in it, wherever that is
          .rect(-FAR, -FAR, 3 * FAR, 3 * FAR)
          .fill("#07050a")
        if (radius > 1) {
          curtain.circle(RUNNER_X - 4, GROUND - 26, radius).cut()
        }
      }
    },
  }
}
