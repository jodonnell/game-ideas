import { Container, Graphics, type Renderer } from "pixi.js"
import type { View } from "@/src/session/game"
import { FIELD } from "@/src/sim/field"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { drawCrack } from "./cracks"
import { drawShape } from "./danger"
import { createFigures, createWords } from "./figures"
import { theGlass } from "./glass"
import { angleOf, pointAt } from "./polar"
import { createMark, createStars, drawTies, drawWakes } from "./selves"
import { distance, ORBIT, SECTOR, TURN } from "./sim/circle"
import { mirrorsAt, selvesAt } from "./sim/mirrors"
import type { State } from "./sim/rules"
import type { Shape } from "./sim/shapes"
import { BAR_BEATS, beatAt, stageAt } from "./sim/stages"
import { theMusic } from "./speakers"
import { createSplinters } from "./splinters"

/** The longest run since the page was opened, in steps. */
let best = 0

/** In the last beats of a stage, the next cracks grow in from the rim. */
const ANNOUNCED_BEATS = 4

/** Once the last stones are gone, the next reflections show, but aren't yet real. */
const FORESEEN_BEATS = 1.5

/** For how long after a crack light ties the player to their reflections. */
const TIED_BEATS = 4

/** For how many steps a self leaves a wake. */
const WAKE_STEPS = 12

/** How many places a stone may be off to have missed only just. */
const CLOSE = 2

/** After so many steps, someone who doesn't begin again is told how. */
const HINT_AFTER = 50

/** How far out the moves are painted, besides on the circle. */
const RIMS = [330, 690]

/** All is drawn in by surges, in each beat most at its beginning. */
const surge = (beat: number) => 0.5 + 2.4 * Math.exp(-5 * (beat % 1))

const isCalm = matchMedia("(prefers-reduced-motion: reduce)")

/** From one place to another, the short way round. */
const between = (from: number, to: number, alpha: number) => {
  const way = ((to - from + TURN * 1.5) % TURN) - TURN / 2
  return from + way * alpha
}

const tiltAt = (stage: number) => angleOf(mirrorsAt(stage)[0] ?? 0)

export const createView = (field: Container): View<State> => {
  const { glass, sprite } = theGlass()
  let renderer: Renderer | null = null
  sprite.onRender = (by) => {
    renderer = by
  }

  const cracks = new Graphics()
  const orbit = new Graphics()
    .circle(0, 0, ORBIT)
    .stroke({ width: 6, color: "#07060c", alpha: 0.6 })
    .circle(0, 0, ORBIT)
    .stroke({ width: 1.5, color: "#a9c4f2", alpha: 0.6 })
  const danger = new Graphics()
  const ties = new Graphics()
  const wakes = new Graphics()
  const mark = createMark()
  const ghosts = createStars(false)
  const selves = createStars(true)
  const splinters = createSplinters()
  const ended = createFigures(46, 0.5)
  ended.element.y = -30
  const record = createWords("new best", 10, 0.5)
  record.y = -50
  const hint = createWords("space", 10, 0.5)
  hint.y = 34
  const end = new Container({
    children: [
      new Graphics().circle(0, 0, 78).fill({ color: "#07060c", alpha: 0.85 }),
      ended.element,
      record,
      hint,
    ],
  })
  const middle = new Container({
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    children: [
      cracks,
      orbit,
      ties,
      wakes,
      danger,
      mark,
      ghosts.element,
      selves.element,
      splinters.element,
      end,
    ],
  })

  const time = createFigures(60, 0)
  time.element.position.set(44, 40)
  const bestWord = createWords("best", 13, 0)
  bestWord.position.set(46, 125)
  const bestTime = createFigures(20, 0)
  bestTime.element.position.set(106, 121)
  field.addChild(sprite, middle, time.element, bestWord, bestTime.element)

  glass.change(0, 0)
  /** The music may only be allowed once the run has begun. */
  let music: ReturnType<typeof theMusic> = null
  middle.on("destroyed", () => music?.stop())

  /** What the last run left behind. It goes back to where it came from. */
  let leaving: { shapes: readonly Shape[]; time: number } = {
    shapes: [],
    time: 0,
  }
  let sinceLeft = 100
  let isRecord = false
  /** Where the player was in the last steps. */
  let trail: number[] = []
  /** How hard the picture is hit, from 1 down to 0. */
  let punch = 0

  const paint = (before: State, now: State, stage: number) => {
    const last = selvesAt(before.place, stage)
    for (const [i, place] of selvesAt(now.place, stage).entries()) {
      const to = angleOf(place)
      const from = angleOf(between(place, last[i], 1))
      const hasMoved = from !== to
      const color = i === 0 ? 0 : 1
      glass.paint({ from, to, radius: ORBIT, width: 14, color, alpha: 1 })
      // Thrown to the rim, it is drawn in over all of the glass.
      for (const radius of RIMS) {
        const width = radius * (hasMoved ? 0.14 : 0.05)
        glass.paint({ from, to, radius, width, color, alpha: 1 })
      }
    }
  }

  /** Sparks fly where a stone has only just missed a self. */
  const sparkle = ({ shapes, place, lasted }: State, stage: number) => {
    const arriving = shapes.filter(({ arrives }) => arrives === lasted - 2)
    for (const self of selvesAt(place, stage)) {
      const isClose = arriving.some((shape) => {
        const edge = (shape.stones * SECTOR) / 2
        return distance(shape.place, self) <= edge + CLOSE
      })
      if (!isClose) continue
      const at = pointAt(angleOf(self), ORBIT + 8)
      splinters.burst({ at, count: 9, speed: 6, size: 6, color: "#ffffff" })
      music?.graze()
    }
  }

  const onHit = ({ hit, place, lasted }: State) => {
    if (!hit) return
    const self = selvesAt(place, beatAt(lasted).stage)[hit.self]
    const at = pointAt(angleOf(self), ORBIT)
    splinters.burst({ at, count: 46, speed: 11, size: 13, color: "#ffffff" })
    splinters.burst({ at, count: 18, speed: 7, size: 10, color: "#ffb13d" })
    punch = 1
  }
  const onCrack = (state: State, stage: number) => {
    glass.change(stage, tiltAt(stage))
    // The paint blooms in the new symmetry.
    for (let i = 0; i < 12; i += 1) {
      const radius = 130 + i * 48
      const from = Math.random() * 7
      const color = i % 2 ? 1 : 0
      const width = radius * 0.12
      glass.paint({ from, to: from + 0.4, radius, width, color, alpha: 1 })
    }
    for (const place of selvesAt(state.place, stage).slice(1)) {
      const at = pointAt(angleOf(place), ORBIT)
      splinters.burst({ at, count: 16, speed: 6, size: 9, color: "#c8f6ff" })
    }
    for (const mirror of mirrorsAt(stage)) {
      for (let i = -6; i <= 6; i += 1) {
        const at = pointAt(angleOf(mirror), i * 60)
        splinters.burst({ at, count: 5, speed: 8, size: 12, color: "#a9c4f2" })
      }
    }
    punch = 0.7
  }

  return {
    draw(before, now, alpha) {
      const at = now.hit
        ? now.lasted
        : now.lasted - 1 + (now.lasted === 0 ? 1 : alpha)
      const { stage, beat } = beatAt(now.lasted)
      const place = between(before.place, now.place, alpha)
      const left = stageAt(stage).bars * BAR_BEATS - beat

      // The glass gives a little more on each beat, and snaps back as it cracks.
      const jolts = Math.max(0, Math.floor(ANNOUNCED_BEATS - left))
      const jolt = 1 - Math.exp(-8 * (beat % 1))
      const given = left < ANNOUNCED_BEATS ? jolts + jolt : 0
      const isForeseen = left < FORESEEN_BEATS
      glass.slip(mirrorsAt(stage + 1).map(angleOf), now.hit ? 0 : 7 * given)

      middle.scale.set(1 + 0.05 * punch * punch)
      const shake = isCalm.matches ? 0 : 9 * punch * punch
      middle.position.set(
        FIELD.width / 2 + (Math.random() - 0.5) * shake,
        FIELD.height / 2 + (Math.random() - 0.5) * shake,
      )

      const here = selvesAt(place, stage)
      const next = selvesAt(place, stage + 1)
      selves.show(here.filter((_, i) => i !== now.hit?.self))
      ghosts.show(isForeseen ? next.slice(1) : [])
      mark.visible = stage > 0 && now.hit?.self !== 0
      mark.position.copyFrom(pointAt(angleOf(place), ORBIT))
      wakes.clear()
      if (!now.hit) {
        const way = [...trail.slice(0, -1), place]
        drawWakes(
          wakes,
          way.map((each) => selvesAt(each, stage)),
        )
      }
      ties.clear()
      if (!now.hit && isForeseen) drawTies(ties, next, { beat, alpha: 1 })
      else if (!now.hit && beat < TIED_BEATS) {
        drawTies(ties, here, { beat, alpha: 1 - beat / TIED_BEATS })
      }

      if (renderer) glass.draw(renderer, alpha)

      cracks.clear()
      for (const mirror of mirrorsAt(stage)) {
        const healed = Math.min(1, beat / 2)
        drawCrack(cracks, mirror, { grown: 1, healed })
      }
      for (const mirror of mirrorsAt(stage + 1)) {
        drawCrack(cracks, mirror, {
          grown: given / ANNOUNCED_BEATS,
          healed: 0,
        })
      }

      danger.clear()
      const gone = sinceLeft - 1 + alpha
      if (gone < 24) {
        const drawing = { time: leaving.time - gone * 9, isReal: false }
        for (const shape of leaving.shapes) {
          drawShape(danger, shape, { ...drawing, hasHit: false })
        }
      }
      now.shapes.forEach((shape, i) => {
        const hasHit = now.hit?.shape === i
        const isReal = now.hit === null || hasHit
        drawShape(danger, shape, { time: at, isReal, hasHit })
      })
      splinters.draw()

      time.show(now.lasted, STEPS_PER_SECOND)
      bestWord.visible = best > 0
      bestTime.element.visible = best > 0
      bestTime.show(best, STEPS_PER_SECOND)
      end.visible = now.hit !== null
      if (!end.visible) return
      ended.show(now.lasted, STEPS_PER_SECOND)
      record.visible = isRecord
      hint.visible = now.over > HINT_AFTER
    },
    onStep(before, now) {
      const { stage, beat } = beatAt(now.lasted)
      if (!music) {
        music = theMusic()
        music?.begin()
      }
      if (now.hit && !before.hit) {
        onHit(now)
        music?.end()
        isRecord = best > 0 && now.lasted > best
        best = Math.max(best, now.lasted)
      }
      if (before.hit && !now.hit) {
        trail = []
        leaving = { shapes: before.shapes, time: before.lasted }
        sinceLeft = 0
        glass.change(0, 0)
        music?.begin()
      } else if (stage !== beatAt(before.lasted).stage) {
        onCrack(now, stage)
        music?.crack()
      }
      sinceLeft += 1
      punch = Math.max(0, punch - 0.06)
      splinters.step()

      if (now.hit === null) {
        paint(before, now, stage)
        trail = [...trail.slice(-WAKE_STEPS), now.place]
        sparkle(now, stage)
        if (Number.isInteger(beat) && !isCalm.matches) {
          let inABeat = 0
          const { beatSteps } = stageAt(stage)
          for (let i = 1; i <= beatSteps; i += 1)
            inABeat += surge(i / beatSteps)
          glass.paintRing(ORBIT, inABeat)
        }
        const ways = selvesAt(now.place, stage).map((self) =>
          Math.sin(angleOf(self)),
        )
        music?.goOn(now.lasted, now.shapes, ways)
      }
      const pace = isCalm.matches ? 0.3 : surge(beat)
      if (renderer) {
        glass.step(renderer, now.hit ? 0.15 : pace, now.hit ? 0.5 : 1)
      }
    },
  }
}
