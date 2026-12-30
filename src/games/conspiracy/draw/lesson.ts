import { Container } from "pixi.js"
import { CUES } from "../sim/course"
import { FETCH, type State } from "../sim/rules"
import { stepAt } from "../sim/tempo"
import { createGiantHand, giantSkin } from "./giant"
import type { paletteAt } from "./palette"
import { GROUND, RUNNER_SIZE, RUNNER_X } from "./place"
import { HAT_HEIGHT, type createRunner } from "./runner"
import { runsOn } from "./mishaps"
import { mix, ramp, smooth } from "./shapes"

const { grabs, lifts, sets } = FETCH
const LIFT = 74
const AWAY = -300

/**
 * Whoever does nothing is taken by the hat, like a kitten, and carried back. Then the
 * same hand does it with them once.
 */
export const createLesson = () => {
  const container = new Container()
  const { graphics: hand, draw: drawHand } = createGiantHand()
  container.addChild(hand)
  container.visible = false
  /** Since when, and from how high up, it leaves as it isn't needed any more */
  let leaving: { at: number; y: number } | null = null

  return {
    container,
    /** At which step of the run the world seems to be, while they are carried. */
    worldAt(
      { at, to }: NonNullable<State["fetched"]>,
      { cue }: State["dodges"][number],
      time: number,
    ) {
      const rests = at + runsOn(CUES[cue], at, time - at, grabs - 2)
      return mix(rests, to, smooth(ramp(time - at, lifts + 6, sets)))
    },
    /** How much is there of what would come next. It makes room for the hand. */
    leavesOf: (since: number) =>
      1 - ramp(since, 6, 30) * (1 - ramp(since, sets - 40, sets - 10)),
    carry(
      since: number,
      runner: ReturnType<typeof createRunner>,
      palette: ReturnType<typeof paletteAt>,
    ) {
      const { skin, shade } = giantSkin(palette)
      const comes = smooth(ramp(since, 8, grabs - 4))
      const up = smooth(ramp(since, lifts, lifts + 22))
      const down = smooth(ramp(since, sets - 18, sets))
      const height = LIFT * (up - down)
      const sway = Math.sin(since * 0.13) * (up - down)
      const top = GROUND - (height + HAT_HEIGHT) * RUNNER_SIZE
      container.visible = true
      hand.position.set(RUNNER_X - 6 + 16 * sway, mix(AWAY, top, comes))
      hand.rotation = 0.05 * sway
      drawHand(skin, shade, 42 * (1 - ramp(since, grabs - 5, grabs)), 0)
      if (since < grabs) return
      runner.act("dangles", since, {
        height,
        x: (16 * sway) / RUNNER_SIZE,
        spin: 0.22 * Math.sin(since * 0.13 - 0.7) * (up - down),
      })
    },
    /** `height` is how far up the runner is, as they are drawn. */
    show(
      { shown }: State,
      time: number,
      height: number,
      palette: ReturnType<typeof paletteAt>,
    ) {
      const cue = shown === null ? null : CUES[shown]
      if (!cue && container.visible) {
        leaving ??= { at: time, y: hand.y }
        const share = ramp(time - leaving.at, 0, 22)
        hand.y = mix(leaving.y, AWAY, smooth(share))
        container.visible = share < 1
        return
      }
      leaving = null
      const ends = cue ? stepAt(Math.max(cue.until, cue.at + 1)) : 0
      container.visible = cue !== null && time < ends + 70
      if (!cue || !container.visible) return
      const { skin, shade } = giantSkin(palette)
      const due = stepAt(cue.at)
      // To slide, it pushes them down by the hat.
      const low =
        cue.action === "slide"
          ? ramp(time, due - 1, due + 4) * (1 - ramp(time, ends, ends + 7))
          : 0
      const lets = smooth(ramp(time, ends + 4, ends + 14))
      const leaves = smooth(ramp(time, ends + 34, ends + 68))
      const top = GROUND - height - mix(HAT_HEIGHT, 52, low) * RUNNER_SIZE
      hand.position.set(
        RUNNER_X - 6 - 74 * low + 60 * lets,
        mix(top - 46 * lets, AWAY, leaves),
      )
      // Now you: it points to where the others come from.
      hand.rotation = 0
      drawHand(skin, shade, 14 * lets, 0.75 * lets)
    },
  }
}
