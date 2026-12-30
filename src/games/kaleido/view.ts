import { Container, Graphics, type Renderer } from "pixi.js"
import type { View } from "@/src/session/game"
import { FIELD } from "@/src/sim/field"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { drawCrack } from "./cracks"
import { drawShape } from "./danger"
import { createBest, createFigures } from "./figures"
import { theGlass } from "./glass"
import { angleOf, pointAt } from "./polar"
import { createStars } from "./selves"
import { ORBIT, SECTOR, TURN } from "./sim/circle"
import { mirrorsAt, selvesAt } from "./sim/mirrors"
import type { State } from "./sim/rules"
import { pointsAt, type Shape } from "./sim/shapes"
import { BAR_BEATS, beatAt, stageAt } from "./sim/stages"
import { theMusic } from "./speakers"
import { createSplinters } from "./splinters"

/** The longest run since the page was opened, in steps. */
let best = 0

/** In the last beats of a stage, the next mirrors are shown, but not yet real. */
const ANNOUNCED_BEATS = 4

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
  const ghosts = createStars(false)
  const selves = createStars(true)
  const splinters = createSplinters()
  const ended = createFigures(52, 0.5)
  ended.element.y = -26
  const middle = new Container({
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    children: [
      cracks,
      orbit,
      danger,
      ghosts.element,
      selves.element,
      splinters.element,
      ended.element,
    ],
  })

  const time = createFigures(60, 0)
  time.element.position.set(44, 40)
  const bestWord = createBest(13)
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
  /** How hard the picture is hit, from 1 down to 0. */
  let punch = 0

  const paint = (before: State, now: State, stage: number) => {
    const moved = now.place !== before.place
    for (const [i, place] of selvesAt(now.place, stage).entries()) {
      const angle = angleOf(place)
      const color = i === 0 ? 0 : 1
      glass.paint({ angle, radius: ORBIT }, 13, color, 0.9)
      // Thrown to the rim, it is drawn in over all of the glass.
      for (const radius of RIMS) {
        const size = radius * (moved ? 0.085 : 0.03)
        glass.paint({ angle, radius }, size, color, moved ? 1 : 0.6)
      }
    }
    for (const shape of now.shapes) {
      const radius = pointsAt(shape, now.lasted)
      if (radius > 460 || radius < 40) continue
      for (let i = 0; i < shape.stones; i += 1) {
        const place = shape.place + (i + 0.5 - shape.stones / 2) * SECTOR
        glass.paint({ angle: angleOf(place), radius }, 6, 1, 0.3)
      }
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
      const spot = { angle: Math.random() * 7, radius }
      glass.paint(spot, radius * 0.13, i % 2 ? 1 : 0, 0.9)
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
      const announced = Math.max(
        0,
        (beat - stageAt(stage).bars * BAR_BEATS + ANNOUNCED_BEATS) /
          ANNOUNCED_BEATS,
      )

      // The glass gives a little more on each beat, and snaps back as it cracks.
      const given = Math.ceil(announced * ANNOUNCED_BEATS)
      const jolt = 1 - Math.exp(-8 * (beat % 1))
      const slip = given === 0 ? 0 : 7 * (given - 1 + jolt)
      glass.slip(mirrorsAt(stage + 1).map(angleOf), now.hit ? 0 : slip)

      middle.scale.set(1 + 0.05 * punch * punch)
      const shake = isCalm.matches ? 0 : 9 * punch * punch
      middle.position.set(
        FIELD.width / 2 + (Math.random() - 0.5) * shake,
        FIELD.height / 2 + (Math.random() - 0.5) * shake,
      )

      const here = selvesAt(place, stage)
      selves.show(
        here.filter((_, i) => i !== now.hit?.self),
        1.25,
      )
      ghosts.show(
        announced > 0 ? selvesAt(place, stage + 1).slice(1) : [],
        1.25,
      )

      if (renderer) glass.draw(renderer, alpha)

      cracks.clear()
      for (const mirror of mirrorsAt(stage)) drawCrack(cracks, mirror, 1)
      for (const mirror of mirrorsAt(stage + 1)) {
        drawCrack(cracks, mirror, announced)
      }

      danger.clear()
      const gone = sinceLeft - 1 + alpha
      if (gone < 24) {
        const earlier = { time: leaving.time - gone * 5, hasHit: false }
        for (const shape of leaving.shapes) {
          drawShape(danger, shape, { ...earlier, alpha: 0.5 - gone / 48 })
        }
      }
      now.shapes.forEach((shape, i) => {
        const hasHit = now.hit?.shape === i
        const isAside = now.hit !== null && !hasHit
        drawShape(danger, shape, {
          time: at,
          alpha: isAside ? 0.35 : 1,
          hasHit,
        })
      })
      splinters.draw()

      time.element.visible = now.hit === null
      ended.element.visible = now.hit !== null
      time.show(now.lasted, STEPS_PER_SECOND)
      ended.show(now.lasted, STEPS_PER_SECOND)
      bestTime.show(best, STEPS_PER_SECOND)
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
        best = Math.max(best, now.lasted)
      }
      if (before.hit && !now.hit) {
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
