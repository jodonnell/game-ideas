import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import type { State } from "../sim/rules"
import { MARGIN, RIGHT } from "./place"
import { createRunner } from "./runner"
import { clamp, mix, ramp, scatter, smooth } from "./shapes"

/** How wide a step is while the run is heard again, and how high a half tone. */
const STEP_WIDTH = 4
const TONE_HEIGHT = 5
const BASE = 610
const LOWEST = 30
const COLORS = { jump: 0x3f8f8a, slide: 0xd99a3d, strike: 0xc8473f }
const RIM = 0xfff1cf

type Heard = Readonly<{
  at: number
  /** How high it stands. */
  top: number
  color: number
}>

const heightOf = (pitch: number) => (pitch - LOWEST) * TONE_HEIGHT

/** What the player played, as a mountain: each note stands as high as it is. */
const readRun = ({ notes, dodges }: State): readonly Heard[] =>
  [
    ...notes.flatMap(({ at, voice, pitches, isWritten }) =>
      isWritten && (voice === "jump" || voice === "slide" || voice === "strike")
        ? [{ at, top: heightOf(Math.max(...pitches)), color: COLORS[voice] }]
        : [],
    ),
    // Where they were hit, there is a hole.
    ...dodges.flatMap(({ at, isHit }) =>
      isHit ? [{ at, top: 0, color: 0x2a1830 }] : [],
    ),
  ].sort((a, b) => a.at - b.at)

/** The view while the player hears what they played. */
export const createMemory = (state: State, ended: number) => {
  const container = new Container()
  const heard = readRun(state)
  const sky = new Graphics()
    .rect(-MARGIN, -MARGIN, RIGHT + MARGIN, FIELD.height + 2 * MARGIN)
    .fill(0x1b1330)
  for (let i = 0; i < 90; i += 1) {
    sky.circle(
      scatter(i, 1) * FIELD.width,
      scatter(i, 2) * 430,
      0.8 + 1.6 * scatter(i, 3),
    )
  }
  sky.fill({ color: 0xffe9c4, alpha: 0.5 })
  const dawn = new Graphics()
    .circle(FIELD.width / 2, 660, 520)
    .fill({ color: 0xff9d5c, alpha: 0.18 })
    .circle(FIELD.width / 2, 660, 390)
    .fill({ color: 0xffb870, alpha: 0.25 })
    .circle(FIELD.width / 2, 660, 270)
    .fill({ color: 0xffd58a, alpha: 0.4 })

  const mountain = new Container()
  const known = new Graphics()
  const crest = new Graphics()
  heard.forEach(({ at, top, color }, i) => {
    const next = heard[i + 1]
    const from = at * STEP_WIDTH
    const to = Math.min(next?.at ?? at + 40, at + 70) * STEP_WIDTH
    const lean = next ? (heightOf(LOWEST) + next.top - top) * 0.12 : 0
    known.poly([from, 200, from, -top, to, -top - lean, to, 200]).fill(color)
    if (top > 0) {
      crest.poly([
        from,
        -top,
        to,
        -top - lean,
        to,
        -top - lean + 7,
        from,
        -top + 7,
      ])
    }
  })
  crest.fill(RIM)
  const floor = new Graphics()
    .rect(-MARGIN, 0, RIGHT + MARGIN, 700)
    .fill(0x120b1f)
  mountain.addChild(known, crest)

  const cover = new Graphics()
    .rect(0, -MARGIN, 2 * FIELD.width, FIELD.height + 2 * MARGIN)
    .fill(0x1b1330)
  const runner = createRunner()
  const figure = new Container()
  figure.addChild(runner.graphics)
  figure.scale.set(0.62)
  container.addChild(sky, dawn, mountain, floor, cover, figure)

  let height = 0
  return {
    container,
    /** `now` is how many steps of the run have been heard again. */
    draw(now: number, isOver: boolean, sinceOver: number, beat: number) {
      const index = heard.findLastIndex(({ at }) => at <= now)
      const under = heard[index]?.top ?? 0
      const from = heard[index]?.at ?? 0
      const next = heard[index + 1]
      const wait = Math.min(24, (next?.at ?? now + 24) - from)
      const hop = next ? Math.max(0, 1 - ramp(next.at - now, 0, wait)) : 0
      const to = mix(under, next?.top ?? under, smooth(hop))
      const lift = 16 * Math.sin(Math.PI * hop)
      height = mix(height, to, 0.1)

      const last = heard.at(-1)?.at ?? 1
      const out = isOver ? smooth(ramp(sinceOver, 0, 100)) : 0
      const whole = (FIELD.width * 0.8) / (last * STEP_WIDTH)
      const wide = Math.exp(mix(0, Math.log(whole), out))
      // It ends as the whole mountain, with room for the words above.
      mountain.scale.set(wide, mix(1.25, 0.8, out))
      mountain.x = mix(520 - now * STEP_WIDTH, FIELD.width * 0.1, out)
      mountain.y = mix(BASE - 60 + height * 0.75, BASE, out)
      floor.y = mountain.y
      cover.x = 520 + 4
      cover.visible = out === 0
      cover.alpha = 0.86
      dawn.alpha = mix(0.35, 1, out)
      figure.visible = !isOver
      figure.position.set(520, mountain.y - to * mountain.scale.y - lift)
      runner.draw(
        { ...state, body: null, flair: null, dodges: [] },
        now,
        beat / 2,
        clamp(now / ended),
      )
    },
  }
}
