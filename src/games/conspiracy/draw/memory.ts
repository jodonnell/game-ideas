import { Container, FillGradient, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { CUES } from "../sim/course"
import { bandOf, type State } from "../sim/rules"
import { BARS, BEATS_PER_BAR } from "../sim/score"
import { beatAt, stepAt } from "../sim/tempo"
import { createBand } from "./band"
import { createLights } from "./lights"
import { mixColors, paletteAt } from "./palette"
import { DANGER, MARGIN, RIGHT } from "./place"
import { createPlaying } from "./playing"
import { createRunner } from "./runner"
import { clamp, mix, ramp, scatter, smooth } from "./shapes"
import { createTroll } from "./troll"

/** The whole piece, in steps. */
const LENGTH = stepAt(BARS * BEATS_PER_BAR)
/** How wide a step of time is on the way up, and how high a half tone. */
const STEP_WIDTH = 5.6
const TONE_HEIGHT = 7
const MIDDLE_TONE = 66
/** Where the runner is on the screen on the way up, and how large. */
const PLACE = { x: 430, y: 440 }
const SIZE = 1.3
/** Where the whole mountain is in the end: its foot on the left, and its top. */
const FOOT = { x: 40, y: 690 }
const TOP = { x: 850, y: 455 }
const WHOLE = (TOP.x - FOOT.x) / (LENGTH * STEP_WIDTH)
const HEIGHT = (FOOT.y - TOP.y) / WHOLE

const COLORS = { jump: 0x6fd9c8, slide: 0xffc24d, strike: 0xff6a5c }
const DARK = 0x0c0710
/** The rock in layers: the light of the sky falls on the uppermost. */
const ROCKS = [
  { deep: 0, color: 0x33275c },
  { deep: 30, color: 0x241b44 },
  { deep: 120, color: 0x1b1433 },
  { deep: 260, color: 0x130e25 },
]
const ROCK = 0x241b44
/** Those who stand along the way */
const SINGER = { size: 0.72, asleep: 0x2c2350 }

/** It gets steeper and steeper, as the piece gets faster. */
const climbAt = (step: number) => HEIGHT * clamp(step / LENGTH, 0, 1.2) ** 1.6

type Stair = Readonly<{ at: number; high: number; cue: number; order: number }>

/** Each note of the tune is a stair, as high as it sounds. */
const STAIRS: readonly Stair[] = CUES.flatMap(({ tones }, cue) =>
  tones.map(({ at, pitches }, order) => {
    const step = stepAt(at)
    return {
      at: step,
      high: climbAt(step) + (Math.max(...pitches) - MIDDLE_TONE) * TONE_HEIGHT,
      cue,
      order,
    }
  }),
)

const endOf = (index: number) => STAIRS[index + 1]?.at ?? LENGTH

/** The sky from the night to the morning, at the top and at the bottom. */
const SKIES = [
  { high: 0x0b0a20, low: 0x2a1f52 },
  { high: 0x1a1748, low: 0x7a3f78 },
  { high: 0x35509a, low: 0xf08f6e },
  { high: 0x5b8fc4, low: 0xffe3b0 },
]

const skyAt = (share: number) => {
  const place = clamp(share) * (SKIES.length - 1)
  const i = Math.min(SKIES.length - 2, Math.floor(place))
  return {
    high: mixColors(SKIES[i].high, SKIES[i + 1].high, place - i),
    low: mixColors(SKIES[i].low, SKIES[i + 1].low, place - i),
  }
}

const wholeField = () =>
  new Graphics().rect(
    -MARGIN,
    -MARGIN,
    RIGHT + 2 * MARGIN,
    FIELD.height + 2 * MARGIN,
  )

const createSky = () => {
  const container = new Container()
  const low = wholeField().fill(0xffffff)
  const high = wholeField().fill(
    new FillGradient({
      type: "linear",
      start: { x: 0, y: 0 },
      end: { x: 0, y: 1 },
      colorStops: [
        { offset: 0.1, color: "rgba(255,255,255,1)" },
        { offset: 0.8, color: "rgba(255,255,255,0)" },
      ],
    }),
  )
  const stars = new Graphics()
  for (let i = 0; i < 110; i += 1) {
    stars.circle(
      scatter(i, 1) * FIELD.width,
      scatter(i, 2) * 560,
      0.8 + 1.8 * scatter(i, 3) ** 2,
    )
  }
  stars.fill(0xffe9c4)
  const sun = new Graphics()
    .circle(0, 0, 210)
    .fill({ color: 0xfff4d0, alpha: 0.35 })
    .circle(0, 0, 150)
    .fill(0xfff4d0)
  const moon = new Graphics()
    .circle(0, 0, 120)
    .fill({ color: 0xf4ecd0, alpha: 0.07 })
    .circle(0, 0, 84)
    .fill({ color: 0xf4ecd0, alpha: 0.1 })
    .circle(0, 0, 56)
    .fill(0xf4ecd0)
    .circle(-18, -12, 11)
    .circle(14, 18, 15)
    .circle(20, -20, 6)
    .fill(0xdcd0b0)
  // Other mountains, and clouds. The higher they climb, the lower these are.
  const ranges = [0, 1, 2].map((layer) => {
    const range = new Graphics()
    const points: number[] = [-MARGIN, 1400]
    for (let i = 0; i <= 28; i += 1) {
      points.push(
        -MARGIN + i * 60,
        (i % 2) * (60 + 40 * layer) + 90 * scatter(i, layer + 11),
      )
    }
    range.poly([...points, -MARGIN + 28 * 60, 1400]).fill(0xffffff)
    return range
  })
  const clouds = Array.from({ length: 9 }, (_, i) => {
    const cloud = new Graphics()
    for (let puff = 0; puff < 5; puff += 1) {
      cloud.ellipse(
        (puff - 2) * 62,
        -14 * scatter(i, puff) * (2 - Math.abs(puff - 2)),
        70,
        20 + 16 * scatter(i, puff + 9),
      )
    }
    cloud.fill(0xffffff)
    return cloud
  })
  container.addChild(low, high, stars, moon, sun, ...ranges, ...clouds)
  return {
    container,
    /** `share` of the piece, `climbed` in the same way, and how much is seen. */
    draw(share: number, climbed: number, out: number, time: number) {
      const sky = skyAt(share)
      low.tint = sky.low
      high.tint = sky.high
      stars.alpha = 0.8 * (1 - ramp(share, 0.35, 0.8))
      // The moon goes down while they climb.
      moon.position.set(1010 - 160 * share, 150 + 900 * share ** 1.3)
      moon.visible = share < 0.6
      sun.visible = share > 0.95 && out > 0
      sun.position.set(TOP.x, mix(700, TOP.y - 10, out))
      ranges.forEach((range, layer) => {
        range.x = -((time * (0.05 + 0.05 * layer)) % 120)
        const sunk = climbed * (150 + 130 * layer)
        range.y = mix(330 + 70 * layer + sunk, 480 + 50 * layer, out)
        range.tint = mixColors(sky.low, sky.high, 0.2 + 0.3 * layer)
      })
      clouds.forEach((cloud, i) => {
        const gap = 1700 / clouds.length
        const drift = i * gap - time * (0.25 + 0.1 * (i % 3))
        cloud.x = (((drift % 1700) + 1700) % 1700) - 200
        cloud.y =
          mix(-500, 640, climbed * 1.5 - 0.25 * scatter(i, 21)) +
          70 * scatter(i, 20)
        cloud.tint = mixColors(
          mixColors(sky.high, sky.low, 0.7),
          0xffffff,
          0.16,
        )
        cloud.scale.set(1 - out)
      })
    },
  }
}

/** The one whose head it is, seen from outside. */
const drawFace = (graphics: Graphics, hasSpoon: boolean, time: number) => {
  graphics.clear()
  const isBlinking = time % 260 < 9
  for (const side of [-1, 1]) {
    const x = side * 62
    if (hasSpoon) {
      // As glad as he can be
      graphics
        .moveTo(x - 30, 8)
        .quadraticCurveTo(x, -34, x + 30, 8)
        .stroke({ width: 9, color: DANGER, cap: "round" })
    } else {
      graphics
        .poly([x - 36, -8, x - 6, -22, x + 34, -8, x + 12, 14, x - 20, 12])
        .fill(DANGER)
        .circle(x + 2 + 4 * Math.sin(time * 0.02), -11, 8)
        .fill(DARK)
      if (isBlinking) graphics.rect(x - 40, -26, 80, 44).fill(ROCK)
    }
    const slant = hasSpoon ? -6 : 14
    graphics
      .poly([
        x - 46,
        -34 - side * -slant,
        x + 46,
        -34 + side * -slant,
        x + 42,
        -52 + side * -slant,
        x - 42,
        -52 - side * -slant,
      ])
      .fill(0x2d2350)
  }
  if (hasSpoon) {
    graphics
      .moveTo(-74, 58)
      .quadraticCurveTo(0, 104, 74, 58)
      .quadraticCurveTo(0, 66, -74, 58)
      .fill(DANGER)
      .moveTo(-120, 74)
      .lineTo(92, 70)
      .stroke({ width: 13, color: DARK, cap: "round" })
      .moveTo(-120, 74)
      .lineTo(92, 70)
      .stroke({ width: 7, color: 0xffcf3f, cap: "round" })
      .ellipse(112, 69, 30, 19)
      .fill(DARK)
      .ellipse(112, 69, 26, 15)
      .fill(0xffcf3f)
      .ellipse(114, 68, 16, 8)
      .fill(0xfff3b8)
  } else {
    graphics
      .moveTo(-58, 78)
      .quadraticCurveTo(0, 42, 58, 78)
      .stroke({ width: 9, color: DANGER, cap: "round" })
  }
}

/**
 * The view while the player hears what they played: they climb the mountain from
 * outside, and each note that they play lights the stair that it is. In the end, all
 * of the mountain can be seen, and how much of it they lit.
 */
export const createMemory = (
  state: State,
  /** From which step on so many instruments had dropped out. */
  losses: readonly Readonly<{ from: number; lost: number }>[],
) => {
  const isCaught = state.end?.isCaught === true
  const ended = state.end?.at ?? LENGTH
  const container = new Container()
  const sky = createSky()
  const rock = new Graphics()
  const choir = new Container()
  const glow = createLights()
  const orchestra = createPlaying()
  /** Outside, and with all of the light there is. */
  const palette = paletteAt(BARS + 1, 1)
  const face = new Graphics()
  face.scale.set(0.86)
  face.position.set(TOP.x + 14, 606)
  const lights = new Graphics()
  const band = createBand()
  const runner = createRunner()
  const figure = new Container()
  figure.addChild(runner.graphics)
  container.addChild(
    sky.container,
    glow.sky,
    choir,
    rock,
    face,
    lights,
    band.container,
    figure,
    glow.air,
  )

  /** When each stair was lit, or null. */
  const litAt = STAIRS.map(({ at, cue, order }) => {
    const dodge = state.dodges[cue]
    if (!dodge || dodge.isHit) return null
    return order === 0 ? dodge.at : Math.max(at, dodge.at)
  })
  const written = state.notes.filter(({ isWritten }) => isWritten)
  let sounded = 0

  /** What they did at that moment. */
  const stateAt = (now: number): State => {
    const dodges = state.dodges.filter(({ at }) => at <= now)
    const moveOf = (isStrike: boolean) => {
      const dodge = dodges.findLast(
        ({ cue }) => (CUES[cue].action === "strike") === isStrike,
      )
      if (!dodge || dodge.isHit) return null
      const { action, until } = CUES[dodge.cue]
      return {
        action,
        from: dodge.at,
        until: isStrike ? dodge.at + 14 : stepAt(until),
        cue: dodge.cue,
      }
    }
    return { ...state, body: moveOf(false), flair: moveOf(true), dodges }
  }

  const drawMountain = (
    now: number,
    xAt: (step: number) => number,
    yAt: (high: number) => number,
    out: number,
  ) => {
    rock.clear()
    lights.clear()
    const near = 1 - ramp(out, 0, 0.35)
    const first = Math.max(
      0,
      STAIRS.findLastIndex(({ at }) => xAt(at) < -MARGIN),
    )
    let last = STAIRS.findIndex(({ at }) => xAt(at) > RIGHT)
    if (last < 0) last = STAIRS.length
    const outline = [xAt(first === 0 ? -400 : STAIRS[first].at), 900]
    if (first === 0) {
      outline.push(xAt(-400), yAt(0), xAt(STAIRS[0].at) - 14 * near, yAt(0))
    }
    for (let i = first; i < last; i += 1) {
      const y = yAt(STAIRS[i].high)
      const rough = 5 * near
      outline.push(
        xAt(STAIRS[i].at) - 8 * near + rough * scatter(i, 2),
        y,
        xAt(endOf(i)) - 8 * near - rough * scatter(i, 3),
        y + rough * scatter(i, 4),
      )
    }
    if (last === STAIRS.length) {
      // The other side, where nobody went
      const top = { x: xAt(LENGTH), y: yAt(climbAt(LENGTH)) }
      for (const [x, y] of [
        [0, 0],
        [40, 60],
        [120, 90],
        [190, 170],
        [300, 210],
        [470, 330],
      ]) {
        outline.push(top.x + x + 90 * near, top.y + y)
      }
      outline.push(top.x + 560, 900)
    } else outline.push(xAt(STAIRS[last].at), 900)
    for (const { deep, color } of ROCKS) {
      const down = deep * near
      if (near === 0 && deep > 0 && color !== ROCK) continue
      rock.poly(outline.map((each, i) => (i % 2 === 0 ? each : each + down)))
      rock.fill(color)
    }

    // Its inhabitants look out of their windows, as they hear it too.
    if (near > 0) {
      for (let i = first; i < last; i += 1) {
        const x = xAt(STAIRS[i].at)
        const y = yAt(climbAt(STAIRS[i].at))
        if (i % 3 === 0) {
          const down = 90 + 60 * scatter(i, 5)
          rock
            .poly([x, y + down, x + 90, y + down + 24, x + 46, y + down + 150])
            .fill({ color: 0x2f2556, alpha: 0.55 * near })
        }
        if (i % 7 === 2) {
          const down = 170 + 70 * scatter(i, 6)
          const isAwake = STAIRS[i].at < now + 60
          rock
            .ellipse(x + 40, y + down, 30, 36)
            .fill({ color: DARK, alpha: near })
          if (isAwake) {
            const look = clamp((PLACE.x - x) / 60, -4, 4)
            for (const side of [-1, 1]) {
              rock
                .circle(x + 40 + side * 11, y + down - 4, 8)
                .fill({ color: 0xffd977, alpha: near })
                .circle(x + 40 + side * 11 + look, y + down - 8, 3.4)
                .fill({ color: DARK, alpha: near })
            }
          }
        }
      }
    }

    for (let i = first; i < last; i += 1) {
      const { at, high, cue, order } = STAIRS[i]
      const lit = litAt[i]
      const color = COLORS[CUES[cue].action]
      const x = xAt(at) - 8 * near
      const wide = Math.max(1.6, xAt(endOf(i)) - 8 * near - x - 4 * near)
      const y = yAt(high)
      if (lit !== null && now >= lit) {
        const age = now - lit
        const fresh = Math.exp(-age / 9)
        const thick = mix(6, 10, near) + 8 * fresh * near
        for (const [deep, alpha] of [
          [74, 0.1],
          [44, 0.14],
          [20, 0.24],
        ]) {
          lights
            .rect(x, y, wide, deep * mix(0.55, 1 + 0.5 * fresh, near))
            .fill({ color, alpha })
        }
        lights
          .rect(x, y - thick / 2, wide, thick)
          .fill(mixColors(color, 0xffffff, 0.25 + 0.75 * fresh))
        if (age < 26 && near > 0) {
          const share = age / 26
          lights
            .circle(x + 20, y - 8, 16 + 60 * share)
            .stroke({ width: 5 * (1 - share), color, alpha: 0.8 * near })
        }
      } else {
        lights
          .rect(x, y - 2, wide, 3 * near + 1)
          .fill({ color: 0x4a3d78, alpha: 0.8 })
      }
      // Where they were hit, it has bitten.
      const dodge = state.dodges[cue]
      if (order === 0 && dodge?.isHit && now >= dodge.at) {
        const size = mix(0.45, 1, near)
        for (let tooth = 0; tooth < 4; tooth += 1) {
          const from = x + tooth * 22 * size
          lights
            .poly([
              from,
              y + 4,
              from + 20 * size,
              y + 4,
              from + 10 * size,
              y - 24 * size,
            ])
            .fill(DANGER)
            .stroke({ width: 3 * size, color: DARK, join: "round" })
        }
      }
    }
  }

  type Singer = Readonly<{
    troll: ReturnType<typeof createTroll>
    tall: number
  }>
  const singers = new Map<number, Singer>()

  /**
   * All who came at them stand where that was, and sing the notes that they were
   * after all along. Who hit the runner can't sing for laughing.
   */
  const drawChoir = (
    now: number,
    time: number,
    xAt: (step: number) => number,
    yAt: (high: number) => number,
    out: number,
  ) => {
    choir.visible = out < 0.4
    if (!choir.visible) return
    choir.alpha = 1 - ramp(out, 0, 0.35)
    STAIRS.forEach(({ cue, order }, i) => {
      if (order !== 0) return
      // In the middle of their stairs, so that they are still there when it ends
      const { at, high } = STAIRS[i + (CUES[cue].tones.length >> 1)]
      const x = xAt(at) + 30
      const isSeen = x > -2 * MARGIN && x < RIGHT + MARGIN
      if (!isSeen) {
        singers.get(cue)?.troll.container.destroy({ children: true })
        singers.delete(cue)
        return
      }
      let singer = singers.get(cue)
      if (!singer) {
        const troll = createTroll(cue + 7)
        choir.addChildAt(troll.container, 0)
        singer = { troll, tall: 0.86 + 0.3 * scatter(cue, 4) }
        singers.set(cue, singer)
      }
      const { troll, tall } = singer
      const dodge = state.dodges[cue]
      const isAwake = dodge !== undefined && now >= dodge.at
      // How long ago the last of its notes was
      let last = -Infinity
      for (let k = i; STAIRS[k]?.cue === cue; k += 1) {
        const lit = litAt[k]
        if (lit !== null && lit <= now) last = lit
      }
      const sings = Math.exp(-(now - last) / 10)
      const laughs = dodge?.isHit && isAwake
      const shakes = laughs ? 5 * Math.sin(time * 0.7) : 0
      const rises = isAwake ? smooth(ramp(now, dodge.at, dodge.at + 8)) : 0
      const size = SINGER.size * tall
      troll.container.scale.set(size, size * (1 + 0.1 * sings))
      troll.container.position.set(
        x,
        yAt(high) + mix(46, 6, rises) - 16 * sings + shakes,
      )
      const color = laughs ? 0x8d84a8 : COLORS[CUES[cue].action]
      troll.look({
        at: { x: PLACE.x - x, y: 40 },
        open: laughs ? 0.14 : isAwake ? 1 : 0.35,
        color: mixColors(
          SINGER.asleep,
          color,
          isAwake ? 0.42 + 0.4 * sings : 0.08,
        ),
        glow: isAwake ? 0xffe9a8 : 0x9a86c8,
      })
      troll.raise(isAwake ? 0.45 + 0.55 * sings : 0)
      troll.say(laughs ? 1.7 + 0.5 * Math.sin(time * 0.7) : 0.3 + 1.6 * sings)
    })
  }

  let isSettled = false
  return {
    container,
    /**
     * `now` is how many steps of the run have been heard again. Before that, all of
     * it goes back down to where it began, and `rewinds` from 0 to 1.
     */
    draw(now: number, time: number, sinceOver: number, rewinds = 1) {
      const isBack = rewinds === 1
      const out = isBack
        ? smooth(ramp(sinceOver, 0, 150))
        : // From further away, so that it can be seen which way it goes
          0.52 * Math.sin(Math.PI * rewinds) ** 0.7
      const index = STAIRS.findLastIndex(({ at }) => at <= now)
      const from = STAIRS[index]?.high ?? 0
      const next = STAIRS[index + 1]
      const high = next
        ? mix(from, next.high, smooth(ramp(now, next.at - 7, next.at)))
        : from
      const beat = beatAt(now)

      const zoom = Math.exp(mix(0, Math.log(WHOLE), out))
      // The camera climbs evenly, and the runner goes up and down with the tune.
      const camera = climbAt(now)
      const place = {
        x: mix(PLACE.x, FOOT.x + now * STEP_WIDTH * WHOLE, out),
        y: mix(PLACE.y, FOOT.y - camera * WHOLE, out),
      }
      const xAt = (step: number) => place.x + (step - now) * STEP_WIDTH * zoom
      const yAt = (each: number) => place.y - (each - camera) * zoom

      const share = now / LENGTH
      sky.draw(share, share ** 1.6, out, time)
      if (!isSettled) drawMountain(now, xAt, yAt, out)
      drawChoir(now, time, xAt, yAt, out)
      isSettled = out === 1
      face.visible = out > 0
      face.alpha = ramp(out, 0.7, 1)
      if (out > 0.7) drawFace(face, isCaught, time)

      // Once they are caught, there is nobody left to show.
      figure.visible = !(isCaught && now >= ended)
      const cheer = isCaught ? 0 : ramp(now, LENGTH - 60, LENGTH)
      const height = runner.draw(
        stateAt(now),
        now,
        beat / 2,
        clamp(share * 1.4),
        { beat: time / 40, share: cheer },
      )
      const size = mix(SIZE, 0.68, out)
      figure.scale.set(size)
      figure.position.set(place.x, yAt(high))

      for (; isBack && sounded < written.length; sounded += 1) {
        if (written[sounded].at > now) break
        band.sound(written[sounded].voice, written[sounded].force)
        orchestra.sound(written[sounded].voice, written[sounded].force)
      }
      const lost = losses.findLast((each) => each.from <= now)?.lost ?? 0
      const playing = bandOf({ ...state, steps: now, lost })
      glow.sky.alpha = 1 - out
      glow.air.alpha = 1 - out
      if (out < 1) {
        glow.draw(
          now * STEP_WIDTH * 0.4,
          beat,
          palette,
          orchestra.update(playing, time),
          0,
        )
      }
      band.container.visible = figure.visible
      band.draw(
        playing,
        { x: place.x, y: figure.y - height * size },
        time,
        time / 40,
        isBack,
      )
    },
  }
}
