import { Container, Graphics, type Renderer } from "pixi.js"
import type { View } from "@/src/session/game"
import { FIELD } from "@/src/sim/field"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { drawCrack } from "./cracks"
import { drawShape, drawTargets, drawThreats, smooth } from "./danger"
import { createFigures, createWords } from "./figures"
import { theGlass } from "./glass"
import { angleOf, pointAt } from "./polar"
import {
  createMark,
  createStars,
  drawBirths,
  drawHidden,
  drawOneself,
  drawShades,
  drawWakes,
  onCircle,
  onTheWay,
} from "./selves"
import { distance, ORBIT, SECTOR, TURN } from "./sim/circle"
import { mirrorsAt, selvesAt } from "./sim/mirrors"
import { AGAIN_AFTER, type State } from "./sim/rules"
import { isPast, type Shape } from "./sim/shapes"
import { BAR_BEATS, beatAt, stageAt, stageStart } from "./sim/stages"
import { theMusic } from "./speakers"
import { createSplinters } from "./splinters"

/** The longest run since the page was opened, in steps. */
let best = 0

/** In the last beats of a stage, the next cracks grow in from the rim. */
const ANNOUNCED_BEATS = 4

/**
 * Once the last stones are gone, the reflections go to where they will be next. A
 * new one comes out of the player.
 */
const LEAVING_BEATS = 1.5
/** They are there a little before the crack makes them real. */
const THERE_BEATS = 0.4

/**
 * From when on a run counts as the best: a beat before the first stones arrive. Before
 * that, there was nothing to dodge.
 */
const COUNTS = stageStart(1) + (BAR_BEATS - 1) * stageAt(1).beatSteps

/** In how many steps the glass of a new run is whole. */
const JOINED = 24

/** For how many steps a self leaves a wake. */
const WAKE_STEPS = 12

/** How many places a stone may be off to have missed only just. */
const CLOSE = 2

/** How far out the moves are painted, besides on the circle. */
const RIMS = [330, 690]

/** All is drawn in by surges, in each beat most at its beginning. */
const surge = (beat: number) => 0.5 + 2.4 * Math.exp(-5 * (beat % 1))

/** How large the ring is that shows how near to the best a run came. */
const SHARE = 95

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
  /** What is under the stones: the shades and wakes of the selves. */
  const wakes = new Graphics()
  const mark = createMark()
  const ghosts = createStars(false)
  const selves = createStars(true)
  const splinters = createSplinters()
  const ended = createFigures(62, 0.5)
  ended.element.y = -36
  const record = createWords("new best", 14, 0.5)
  record.y = -66
  const hint = createWords("space", 18, 0.5)
  hint.y = 46
  /** How much of the best this run was. */
  const share = new Graphics()
  const end = new Container({
    children: [
      new Graphics().circle(0, 0, 104).fill({ color: "#07060c", alpha: 0.85 }),
      share,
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
  const beaten = createWords("new best", 13, 0)
  beaten.position.set(46, 125)
  field.addChild(
    sprite,
    middle,
    time.element,
    bestWord,
    bestTime.element,
    beaten,
  )

  const changeGlass = (stage: number, how: "breaks" | "joins") => {
    // The pieces of a crack are gone just on the next beat.
    const steps = how === "joins" ? JOINED : stageAt(stage).beatSteps
    glass.change(stage, tiltAt(stage), {
      how: isCalm.matches ? "spreads" : how,
      steps,
    })
  }
  changeGlass(0, "joins")
  /** The music may only be allowed once the run has begun. */
  let music: ReturnType<typeof theMusic> = null
  middle.on("destroyed", () => music?.stop())

  /** The best when this run began. */
  let toBeat = best
  let isRecord = false
  /** How much larger the time is than usual, as the best is beaten. */
  let swell = 0
  /** Where the player was in the last steps. */
  let trail: number[] = []
  /** How hard the picture is hit, from 1 down to 0. */
  let punch = 0

  /**
   * What the player does is painted on the glass. The glass is folded along their
   * mirrors, so it does the same for each reflection.
   */
  const paint = (before: State, now: State, beat: number) => {
    const to = angleOf(now.place)
    const from = angleOf(between(now.place, before.place, 1))
    const color = Math.floor(beat) % 2 ? 1 : 0
    glass.paint({ from, to, radius: ORBIT, width: 20, color })
    // Thrown to the rim, it is drawn in over all of the glass.
    for (const radius of RIMS) {
      const width = radius * (from === to ? 0.1 : 0.26)
      glass.paint({ from, to, radius, width, color })
    }
  }

  /** Sparks fly where a stone has only just missed a self, once it can't hit. */
  const sparkle = ({ shapes, place, lasted }: State, stage: number) => {
    // This is their last step: in the next one they are gone.
    const missed = shapes.filter((shape) => isPast(shape, lasted + 1))
    for (const self of selvesAt(place, stage)) {
      const isClose = missed.some((shape) => {
        const edge = (shape.stones * SECTOR) / 2
        return distance(shape.place, self) <= edge + CLOSE
      })
      if (!isClose) continue
      const at = pointAt(angleOf(self), ORBIT + 10)
      splinters.burst({ at, count: 9, speed: 6, size: 6, color: "#5cc8f0" })
      music?.graze()
    }
  }

  /** Paint blooms in the symmetry of the glass, from one radius outwards. */
  const bloom = (inner: number, apart: number) => {
    for (let i = 0; i < 12; i += 1) {
      const radius = inner + i * apart
      const from = Math.random() * 7
      const color = i % 2 ? 1 : 0
      const width = Math.max(apart * 0.5, radius * 0.12)
      glass.paint({ from, to: from + 0.4, radius, width, color })
    }
  }

  const onHit = ({ hit, place, lasted }: State) => {
    if (!hit) return
    const self = selvesAt(place, beatAt(lasted).stage)[hit.self]
    const at = pointAt(angleOf(self), ORBIT)
    splinters.burst({ at, count: 46, speed: 11, size: 13, color: "#ffffff" })
    splinters.burst({ at, count: 18, speed: 7, size: 10, color: "#ffb13d" })
    bloom(40, 14)
    punch = 1
    const part = lasted / best
    share
      .clear()
      .circle(0, 0, SHARE)
      .stroke({ width: 5, color: "#4f6ea8", alpha: 0.35 })
      .moveTo(0, -SHARE)
      .arc(0, 0, SHARE, -Math.PI / 2, (2 * part - 0.5) * Math.PI)
      .stroke({ width: 5, color: "#a9c4f2" })
  }
  const onCrack = (stage: number) => {
    changeGlass(stage, "breaks")
    bloom(130, 48)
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
      const slip = now.hit || isCalm.matches ? 0 : 7 * given
      glass.slip(mirrorsAt(stage + 1).map(angleOf), slip)

      const hard = isCalm.matches ? 0 : punch * punch
      const shake = 9 * hard
      middle.scale.set(1 + 0.05 * hard)
      middle.position.set(
        FIELD.width / 2 + (Math.random() - 0.5) * shake,
        FIELD.height / 2 + (Math.random() - 0.5) * shake,
      )

      const here = selvesAt(place, stage).map(onCircle)
      const isLeaving = !now.hit && left < LEAVING_BEATS
      const real = isLeaving ? here.slice(0, 1) : here
      selves.show(real.filter((_, i) => i !== now.hit?.self))
      const [, ...coming] = selvesAt(place, stage + 1).map(onCircle)
      const gone = (LEAVING_BEATS - left) / (LEAVING_BEATS - THERE_BEATS)
      const part = smooth(gone)
      ghosts.show(
        isLeaving
          ? coming.map((to, i) => onTheWay(here[i + 1] ?? here[0], to, part))
          : here.filter((_, i) => i === now.hit?.self),
      )
      mark.position.copyFrom(pointAt(angleOf(place), ORBIT))
      wakes.clear()
      drawShades(wakes, real)
      drawHidden(wakes, real)
      if (now.hit && now.hit.self > 0) {
        const hit = selvesAt(place, stage)[now.hit.self]
        const over = Math.max(0, now.over - 1 + alpha)
        drawOneself(wakes, [place, hit], Math.min(1, over / AGAIN_AFTER))
      }
      if (!now.hit && stage > 0) drawBirths(wakes, here.slice(1), beat / 2)
      if (!now.hit) {
        const way = [...trail.slice(0, -1), place]
        drawWakes(
          wakes,
          way.map((each) => selvesAt(each, stage)),
        )
      }

      if (renderer)
        glass.draw(renderer, alpha, isCalm.matches ? null : beatAt(at).beat % 1)

      cracks.clear()
      for (const mirror of mirrorsAt(stage)) {
        const healed = Math.min(1, beat / 2)
        drawCrack(cracks, mirror, {
          grown: 1,
          healed,
          alpha: isLeaving ? 1 - part : 1,
        })
      }
      for (const mirror of mirrorsAt(stage + 1)) {
        drawCrack(cracks, mirror, {
          grown: given / ANNOUNCED_BEATS,
          healed: 0,
          alpha: 1,
        })
      }

      danger.clear()
      const first = Math.min(
        ...now.shapes.map(({ arrives }) => arrives).filter((each) => each > at),
      )
      // Two rows in less than a beat are one danger: there is no time to look twice.
      const isNext = ({ arrives }: Shape) =>
        arrives < first + stageAt(stage).beatSteps
      if (!now.hit) {
        // Those that have arrived still hit, until they are through.
        const near = now.shapes.filter(isNext)
        drawThreats(wakes, near, selvesAt(place, stage), at)
        drawTargets(
          danger,
          near.filter(({ arrives }) => arrives > at),
          at,
        )
      }
      now.shapes.forEach((shape, i) => {
        const hasHit = now.hit?.shape === i
        // At the end only what ended it is left.
        if (now.hit === null || hasHit) {
          drawShape(danger, shape, {
            time: at,
            hasHit,
            isCalm: isCalm.matches,
            isNext: isNext(shape),
          })
        }
      })
      splinters.draw(alpha)

      time.element.visible = now.hit === null
      time.show(now.lasted, STEPS_PER_SECOND)
      time.element.scale.set(1 + 0.18 * swell)
      beaten.visible = isRecord && now.hit === null
      bestWord.visible = now.hit !== null || (toBeat > 0 && !isRecord)
      bestTime.element.visible = bestWord.visible
      bestTime.show(best, STEPS_PER_SECOND)
      end.visible = now.hit !== null
      if (!end.visible) return
      ended.show(now.lasted, STEPS_PER_SECOND)
      const { width } = ended.element.getLocalBounds()
      ended.element.scale.set(Math.min(1, (1.6 * SHARE) / width))
      record.visible = isRecord
    },
    onStep(before, now) {
      const { stage, beat } = beatAt(now.lasted)
      const begins = before.hit !== null && now.hit === null
      if (!now.hit && (begins || !music)) {
        music ??= theMusic()
        music?.begin()
      }
      swell *= 0.94
      if (now.lasted >= COUNTS) best = Math.max(best, now.lasted)
      if (toBeat > 0 && now.lasted > toBeat && !isRecord) {
        isRecord = true
        swell = 1
        music?.beat()
      }
      if (now.hit && !before.hit) {
        onHit(now)
        music?.end()
      }
      if (begins) {
        toBeat = best
        isRecord = false
        swell = 0
        trail = []
        changeGlass(0, "joins")
      } else if (stage !== beatAt(before.lasted).stage) {
        onCrack(stage)
        music?.crack()
      }
      punch = Math.max(0, punch - 0.06)
      if (stage > 0 && beat === 1) punch = 0.6
      splinters.step()

      if (now.hit === null) {
        paint(before, now, beat)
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
      // At the end all that was drawn in rushes out again.
      const out = 0.15 - (isCalm.matches ? 0 : 9 * Math.exp(-now.over / 7))
      const pace = isCalm.matches ? 0.3 : surge(beat)
      if (renderer) {
        glass.step(renderer, now.hit ? out : pace, now.hit ? 0.75 : 1)
      }
    },
  }
}
