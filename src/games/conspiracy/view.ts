import { Container, Graphics } from "pixi.js"
import type { View } from "@/src/session/game"
import { FIELD } from "@/src/sim/field"
import { createBand } from "./draw/band"
import { createBird } from "./draw/bird"
import { createFarce } from "./draw/farce"
import { daresAt, glanceAt } from "./draw/glance"
import { drawIris, WIDE_OPEN } from "./draw/iris"
import { backAt, createKing, SPAT } from "./draw/king"
import { createLesson } from "./draw/lesson"
import { createMemory } from "./draw/memory"
import { runsOn } from "./draw/mishaps"
import type { Obstacle } from "./draw/obstacle"
import { createBank, createObstacle } from "./draw/obstacles"
import { createCollapse } from "./draw/collapse"
import { createDarkness } from "./draw/darkness"
import { mixColors, paletteAt } from "./draw/palette"
import {
  BEAT_WIDTH,
  CHEST,
  GROUND,
  REACH,
  RUNNER_SIZE,
  RUNNER_X,
} from "./draw/place"
import { createPlaying } from "./draw/playing"
import { createRunner } from "./draw/runner"
import { createScenery } from "./draw/scenery"
import { clamp, mix, pulse, ramp, scatter, smooth } from "./draw/shapes"
import { createSparks } from "./draw/sparks"
import { createTroll } from "./draw/troll"
import { createWindow, WINDOW_CLOSES } from "./draw/window"
import { CUES } from "./sim/course"
import {
  bandOf,
  FARCE,
  HEARD_FROM,
  PAUSE_STEPS,
  REWIND_STEPS,
  type State,
} from "./sim/rules"
import { BEATS_PER_BAR } from "./sim/score"
import { beatAt, stepAt } from "./sim/tempo"
import { createPerformer } from "./sound/performer"

const barStart = (bar: number) => (bar - 1) * BEATS_PER_BAR
const CHASE = barStart(50)
const LEAP = CUES.length - 2
const LAST_BLOW = CUES.length - 1

/** How many beats before and after its moment an obstacle is there. */
const SEEN_BEFORE = 7
const SEEN_AFTER = 5

/** While it sneaks, it is seen from nearer. Then more and more is seen. */
const CLOSEST = 1.26
/** What stays in its place on the screen meanwhile. */
const ANCHOR = { x: 250, y: 640 }

/** How soon the world comes to rest once they are caught, in steps. */
const RUNS_OUT = 40
/** Which step the run seems to be at, so long after they were caught. */
const runsOut = ({ end, dodges }: State, caughtFor: number) => {
  const last = dodges.at(-1)
  if (!end || !last) return 0
  return end.at + runsOn(CUES[last.cue], end.at, caughtFor, RUNS_OUT)
}

/** How dark it is meanwhile, from 0 to 1 */
const DUSK = 0.72

/** How long the iris takes to open again on who was caught */
const IRIS = 30

/** And to get to the end, when the player has heard enough */
const SKIPS_TO_END = 110
/** And until the window into the hall is shut, if it was still open */
const SHUTS = 14

const CROWD = 8
const CROWD_PARALLAX = 0.5

export const createView = (field: Container): View<State> => {
  const performer = createPerformer()
  /** A leap brings all its notes at once. These are still to come. */
  let unheard: State["notes"][number][] = []
  field.once("destroyed", performer.stop)

  const world = new Container()
  const scenery = createScenery()
  const king = createKing()
  const collapse = createCollapse(SPAT.length)
  scenery.king.addChild(king.container, collapse.container)
  const course = new Container()
  const band = createBand()
  const orchestra = createPlaying()
  const darkness = createDarkness()
  const runner = createRunner()
  const sparks = createSparks()
  const figure = new Container()
  figure.addChild(runner.graphics)
  figure.scale.set(RUNNER_SIZE)
  const shadow = new Graphics().ellipse(0, 0, 54, 9).fill("#000000")
  const giant = new Container()
  const bank = createBank()
  /** Before all but who runs. On the way back, the halls would flicker else. */
  const dusk = new Graphics()
    .rect(-300, -300, FIELD.width + 600, FIELD.height + 600)
    .fill(0x0a0820)
  dusk.alpha = 0
  const farce = createFarce()
  const lesson = createLesson()
  const bird = createBird()
  world.addChild(
    scenery.behind,
    darkness.container,
    course,
    giant,
    bank.container,
    dusk,
    shadow,
    band.container,
    figure,
    band.front,
    bird.graphics,
    farce.front,
    lesson.container,
    sparks.graphics,
    scenery.front,
  )
  // It turns about its middle, so that it can lean and shake.
  world.pivot.set(FIELD.width / 2, FIELD.height / 2)
  world.addChild(farce.curtain)
  farce.front.visible = false
  field.addChild(world)

  const crowd = Array.from({ length: CROWD }, (_, i) => {
    const troll = createTroll(i + 40)
    troll.container.scale.set(0.8)
    scenery.crowd.addChild(troll.container)
    return troll
  })

  const obstacles = new Map<number, Obstacle>()
  let shake = 0
  /** How much nearer it all is for a moment, after a crash */
  let punch = 0
  let drawnAt = 0
  let memory: ReturnType<typeof createMemory> | null = null
  let sight: ReturnType<typeof createWindow> | null = null
  const iris = new Graphics()
  field.addChild(iris)
  /** How many instruments had dropped out from when on */
  const losses: { from: number; lost: number }[] = []

  const placeObstacles = (beat: number) => {
    CUES.forEach(({ at, until }, i) => {
      const isThere = at <= beat + SEEN_BEFORE && until >= beat - SEEN_AFTER
      if (!isThere) {
        obstacles.get(i)?.container.destroy({ children: true })
        obstacles.delete(i)
        return
      }
      if (obstacles.has(i)) return
      const obstacle = createObstacle(i)
      if (!obstacle) return
      obstacles.set(i, obstacle)
      // What comes later is behind what is there already.
      const isLast = [...obstacles.keys()].every((each) => each <= i)
      course.addChildAt(obstacle.container, isLast ? 0 : course.children.length)
    })
  }

  const drawCrowd = (
    beat: number,
    camera: number,
    palette: ReturnType<typeof paletteAt>,
    wildness: number,
    blows: readonly (number | null)[],
  ) => {
    const glance = glanceAt(beat)
    const dares = daresAt(beat)
    // When he is hit, they duck, and don't dare to look for a while.
    const ducks = blows.reduce<number>(
      (most, at) =>
        at === null || beat < at
          ? most
          : Math.max(
              most,
              ramp(beat, at, at + 0.15) * (1 - ramp(beat, at + 1, at + 1.8)),
            ),
      0,
    )
    const gap = 330
    crowd.forEach((troll, i) => {
      const all = gap * CROWD
      // They stand together in twos, so that they can talk about it.
      const pair = Math.floor(i / 2)
      const side = i % 2 === 0 ? 1 : -1
      const place =
        i * gap + 78 * side + 90 * scatter(pair, 9) - camera * CROWD_PARALLAX
      const x = place - all * Math.floor((place + 200) / all)
      // They peep out, look at each other, and are gone again.
      const turn = Math.floor(beat / 4 + pair * 0.37)
      const isUp = scatter(turn, pair) < mix(0.5, 0.95, wildness)
      const within = (beat / 4 + pair * 0.37) % 1
      const comes = isUp
        ? smooth(ramp(within, 0, 0.12)) * (1 - smooth(ramp(within, 0.86, 1)))
        : 0
      const peep = Math.max(comes * (1 - Math.max(ducks, glance)), dares)
      const bob = 12 * wildness * pulse(beat + (i % 2) * 0.5, 3)
      troll.container.position.set(x, mix(GROUND + 90, GROUND - 14, peep) - bob)
      troll.container.visible = peep > 0
      // First they put their heads together, and then both look at the runner.
      const isWhispering = within < 0.5 && wildness < 0.85 && dares === 0
      const leans =
        0.2 * smooth(ramp(within, 0.08, 0.2)) * (1 - ramp(within, 0.46, 0.54))
      troll.container.rotation = wildness < 0.85 ? side * leans : 0
      troll.look({
        at: isWhispering ? { x: side * 100, y: 0 } : { x: RUNNER_X - x, y: 30 },
        open: beat % 7 < 0.2 ? 0 : 1,
        color: palette.near,
        // They are only there to watch, so they are dimmer than what comes.
        glow: mixColors(palette.near, palette.glow, 0.5),
      })
      troll.raise(wildness > 0.6 ? 0.6 + 0.4 * pulse(beat, 2) : 0.1)
      troll.say(isWhispering ? 0.4 + 0.6 * pulse(beat * 2) : 0.5)
    })
  }

  /**
   * Once they are out, the world comes to rest after a few beats, and they stop to
   * look back and cheer.
   */
  const placeOf = (beat: number) => {
    const out = CUES[LAST_BLOW].at + 1.5
    const lasts = 6
    const share = ramp(beat, out, out + lasts)
    return Math.min(beat, out) + lasts * (share - share ** 2 / 2)
  }

  const drawRun = (before: State, now: State, alpha: number) => {
    // Once carried back, they are at an earlier step than before.
    const from = Math.min(before.steps, now.steps)
    const time = from + (now.steps - from) * alpha
    /** How long ago they were caught, or null. */
    const caughtFor = now.end?.isCaught ? time - now.end.at : null
    // Once caught, they still get past what caught them, but no further.
    const last = now.dodges.at(-1)
    const ran =
      now.fetched && last
        ? lesson.worldAt(now.fetched, last, time)
        : caughtFor === null
          ? time
          : runsOut(now, caughtFor)
    const beat = beatAt(ran)
    const bar = beat / BEATS_PER_BAR + 1
    const place = placeOf(beat)
    const camera = place * BEAT_WIDTH - RUNNER_X
    const cheer = ramp(beat, CUES[LAST_BLOW].at + 4.5, CUES[LAST_BLOW].at + 6)
    const playing = orchestra.update(bandOf(now), time)
    const escape = smooth(ramp(bar, 88.3, 89.3))
    /** How much light there is. Outside, there is always enough. */
    const fullness = Math.max(playing.fullness, escape)
    const palette = paletteAt(bar, fullness, playing.flood)
    const wildness = ramp(bar, 18, 74)
    const hurry = ramp(bar, 14, 60)

    // Two feet for two beats while sneaking, and twice that in the chase
    const stride = beat < CHASE ? beat / 2 : place
    scenery.draw(camera, palette, beat, wildness, playing, stride, {
      ruin: ramp(bar, 49.4, 50.6),
      panic: ramp(bar, 49, 51),
      escape,
    })
    const blow = now.dodges[LAST_BLOW]
    const struck = blow && !blow.isHit ? beatAt(blow.at) : null
    const isNear = beat >= CUES[LEAP].at
    if (isNear) giant.addChild(king.container)
    else if (king.container.parent === giant) {
      scenery.king.addChildAt(king.container, 0)
    }
    const blows = SPAT.map((cue) => {
      const dodge = now.dodges[CUES.indexOf(cue)]
      return dodge && !dodge.isHit ? backAt(beatAt(dodge.at)) : null
    })
    king.draw(
      beat,
      palette,
      RUNNER_X,
      struck,
      blows,
      last ? { at: beatAt(last.at), isHit: last.isHit } : null,
      now.dodges.length,
    )
    collapse.draw(beat, palette, blows, escape)
    bank.draw(camera, palette, escape)
    drawCrowd(beat, camera, palette, wildness, blows)
    placeObstacles(beat)
    for (const [i, obstacle] of obstacles) {
      obstacle.draw({ beat, camera, palette, state: now })
      // The others make room for who comes now.
      const isNext = i >= now.next
      obstacle.container.alpha = !isNext
        ? 1
        : caughtFor !== null
          ? 1 - ramp(caughtFor, 6, 30)
          : now.fetched
            ? lesson.leavesOf(time - now.fetched.at)
            : 1
    }
    const height =
      RUNNER_SIZE *
      runner.draw(
        now,
        ran,
        stride,
        hurry,
        { beat: beat / 2, share: cheer },
        // Whoever was just hit has other things to look at.
        now.dodges.at(-1)?.isHit ? 0 : glanceAt(beat),
      )
    figure.position.set(RUNNER_X, GROUND)
    const spoon = runner.spoonEnd()
    bird.draw(now, time, {
      x: RUNNER_X + spoon.x * RUNNER_SIZE,
      y: GROUND + spoon.y * RUNNER_SIZE,
    })
    shadow.position.set(RUNNER_X + 4, GROUND + 6)
    shadow.alpha = 0.35 * clamp(1 - height / 260)
    shadow.scale.set(clamp(1 - height / 400, 0.3))
    darkness.draw(GROUND - height, fullness, beat)
    // They duck when the runner does.
    const { body } = now
    const isLow = body?.action === "slide" && time < body.until
    const above = isLow ? GROUND + 58 : GROUND - height
    band.draw(bandOf(now), { x: RUNNER_X, y: above }, time, beat)
    sparks.draw(time, camera)

    const calms = 0.86 ** clamp(time - drawnAt, 0, 6)
    drawnAt = time
    shake *= calms
    punch *= calms
    const lean = wildness * 0.011 * Math.sin((beat * Math.PI) / 2)
    world.rotation = lean
    const nearer = caughtFor === null ? 0 : smooth(ramp(caughtFor, 6, 44))
    const size =
      mix(CLOSEST, 1.02, smooth(ramp(bar, 6, 26))) +
      0.008 * wildness * pulse(beat) +
      punch +
      0.14 * nearer * smooth(ramp(bar, 6, 26))
    world.scale.set(size)
    world.position.set(
      mix(ANCHOR.x, FIELD.width / 2, size) + shake * Math.sin(time * 2.1),
      mix(ANCHOR.y, FIELD.height / 2, size) + shake * Math.cos(time * 2.7),
    )

    if (now.fetched) lesson.carry(time - now.fetched.at, runner, palette)
    else lesson.show(now, caughtFor === null ? time : Infinity, height, palette)
    if (caughtFor !== null) {
      farce.front.visible = true
      farce.draw(caughtFor, runner, palette)
    }
  }

  return {
    onStep(before, now) {
      performer.onStep(now)
      if (now.replay !== null) return
      const isSetDown = now.steps < before.steps
      if (isSetDown || now.lost !== before.lost) {
        losses.push({ from: now.steps, lost: now.lost })
      }
      if (isSetDown) {
        unheard = now.notes.filter(({ at }) => at > now.steps)
        return
      }
      const comesDown = stepAt(CHASE)
      if (before.steps < comesDown && now.steps >= comesDown) {
        // The hall has fallen in.
        shake = 18
        punch = 0.06
      }
      const camera = beatAt(now.steps) * BEAT_WIDTH
      unheard.push(...now.notes.slice(before.notes.length))
      for (const note of unheard) {
        if (note.at > now.steps) continue
        band.sound(note.voice, note.force)
        orchestra.sound(note.voice, note.force)
      }
      unheard = unheard.filter(({ at }) => at > now.steps)
      const palette = paletteAt(beatAt(now.steps) / BEATS_PER_BAR + 1, 1)
      const dodge = now.dodges.at(-1)
      if (dodge && now.dodges.length > before.dodges.length) {
        const cue = CUES[dodge.cue]
        if (dodge.isHit) {
          shake = 16
          sparks.burst(
            {
              x: camera + 20,
              y: GROUND - 60,
              count: 14,
              colors: [0xffffff, palette.glow, palette.rim],
              force: 420,
              shape: "shard",
            },
            now.steps,
          )
        } else if (cue.action === "strike") {
          const isCrash = cue.at >= barStart(74)
          shake = isCrash ? 15 : 4
          if (isCrash) punch = 0.045
          sparks.strike({
            x: camera + REACH + 26,
            y: CHEST - 4,
            size: isCrash ? 92 : 66,
            born: now.steps,
          })
          sparks.burst(
            {
              x: camera + REACH + 10,
              y: CHEST - 4,
              count: isCrash ? 26 : 12,
              colors: [0xffcf3f, 0xfff3b8, 0x6a5d78],
              force: isCrash ? 700 : 460,
              shape: "shard",
              size: isCrash ? 13 : 8,
            },
            now.steps,
          )
        }
      }
      const { body } = now
      if (
        body &&
        ((body.until <= now.steps && body.until > before.steps) ||
          body.from === now.steps ||
          (body.action === "slide" &&
            now.steps < body.until &&
            now.steps % 3 === 0))
      ) {
        sparks.burst(
          {
            x: camera - 6,
            y: GROUND + 2,
            count: body.action === "slide" ? 2 : 6,
            colors: [palette.rim],
            force: 170,
            shape: "dust",
            size: 9,
          },
          now.steps,
        )
      }
    },
    draw(before, now, alpha) {
      performer.onFrame(now.steps + alpha)
      const { end, replay } = now
      const time = now.steps - 1 + alpha
      const turnsBack = !end
        ? Infinity
        : replay !== null
          ? replay - REWIND_STEPS
          : end.at + (end.isCaught ? FARCE.until : PAUSE_STEPS)
      if (!end || time < turnsBack) {
        drawRun(before, now, alpha)
        return
      }
      if (!memory) {
        memory = createMemory(now, losses)
        field.addChildAt(memory.container, 0)
        farce.front.visible = false
        farce.curtain.visible = false
        sight = createWindow(
          world,
          Math.min(WINDOW_CLOSES, end.at - 60),
          now.dodges.filter(({ isHit }) => isHit).map(({ at }) => at),
        )
        field.addChildAt(sight.container, 1)
      }
      /** The hall as it was at a step */
      const drawPast = (step: number) => {
        const past = memory!.stateAt(step)
        drawRun(past, past, 0)
      }
      const opens = end.isCaught ? ramp(time, turnsBack, turnsBack + IRIS) : 1
      iris.visible = opens < 1
      if (iris.visible) {
        const middle = { x: RUNNER_X + 20, y: GROUND - 120 }
        drawIris(iris, middle, WIDE_OPEN * smooth(opens) ** 1.6)
      }
      if (replay === null) {
        // All that was comes by once more, the other way round.
        const rewinds = ramp(time, turnsBack, turnsBack + REWIND_STEPS)
        memory.container.visible = false
        sight!.draw(HEARD_FROM, 0)
        dusk.alpha =
          DUSK * ramp(rewinds, 0, 0.08) * (1 - ramp(rewinds, 0.86, 1))
        // First they are only shown to stop, and then it goes.
        const from = end.isCaught ? end.at : turnsBack
        drawPast(mix(from, HEARD_FROM, smooth(ramp(rewinds, 0.06, 1))))
        return
      }
      memory.container.visible = true
      dusk.alpha = 0
      const { overAt } = now
      // The first of its frames is still before its first step.
      const heardAt = (at: number) =>
        clamp(at - replay + HEARD_FROM, HEARD_FROM, end.at)
      // Whoever has heard enough is taken to where it ended all the same.
      const over = overAt === null ? 0 : Math.max(0, time - overAt)
      const heard = overAt === null ? time : Math.min(time, overAt)
      const step = heardAt(heard)
      const share = smooth(ramp(over, 0, SKIPS_TO_END))
      memory.draw(mix(step, end.at, share), time, over)

      const since = heard - replay
      const ended = heard - replay + HEARD_FROM - end.at
      const shuts = ramp(Math.max(over, ended), 0, SHUTS)
      const isOpen = sight!.openAt(step, since) && shuts < 1
      sight!.container.visible = isOpen
      if (!isOpen) return
      drawPast(step)
      sight!.draw(step, since, 1 - shuts)
      // Once it is in the sky, all that is there on the stairs is before it.
      const above = sight!.isShrinking(since) ? field : memory.sky
      if (sight!.container.parent !== above) above.addChild(sight!.container)
    },
  }
}
