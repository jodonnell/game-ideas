import { WINDOW, WINDOW_CLOSES, WINDOW_RUNNER } from "./window"
import { Container, FillGradient, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { CUES } from "../sim/course"
import { bandOf, type State } from "../sim/rules"
import { BARS, BEATS_PER_BAR, PARTS } from "../sim/score"
import { beatAt, stepAt } from "../sim/tempo"
import { createBand } from "./band"
import { createBird } from "./bird"
import { createLights } from "./lights"
import { mixColors, paletteAt } from "./palette"
import { DANGER, MARGIN, RIGHT } from "./place"
import { createMarcher } from "./marchers"
import { createPlaying, PART_COLORS, type Playing } from "./playing"
import { createRunner, jumpHeightAt } from "./runner"
import { createSinger } from "./singers"
import { clamp, mix, overshoot, ramp, scatter, smooth, taper } from "./shapes"

/** The whole piece, in steps. */
const LENGTH = stepAt(BARS * BEATS_PER_BAR)
/** How wide a step of time is on the way up, and how high a half tone. */
const STEP_WIDTH = 5.6
const TONE_HEIGHT = 8
/** Where the runner is on the screen on the way up, and how large. */
const PLACE = { x: 430, y: 400 }
const SIZE = 1.45
/** Where the whole mountain is in the end: its foot on the left, and its top. */
const FOOT = { x: 40, y: 740 }
const TOP = { x: 850, y: 432 }
/** How high above the stairs a leap is drawn at most */
const HIGHEST = 165
/** After how many corners a range of mountains is the same again. It is even. */
const PEAKS = 28
const PEAK_WIDTH = 60
/** Leaps that go too high are bent, and not cut off. */
const drawnHeight = (height: number) => {
  const bends = 0.45 * HIGHEST
  const room = HIGHEST - bends
  return height <= bends
    ? height
    : bends + room * Math.tanh((height - bends) / room)
}
/** When whoever was thrown out comes down again, in steps after all was heard */
const COMES_DOWN = 160
/** And when the bird sits down on the mountain that they got out of, and where */
const BIRD_COMES = 330
const SHOULDER = { x: TOP.x + 80, y: TOP.y + 74 }
/** How much of the last row its face needs to each side */
const FACE_ROOM = 165
const WHOLE = (TOP.x - FOOT.x) / (LENGTH * STEP_WIDTH)
const HEIGHT = (FOOT.y - TOP.y) / WHOLE
/** From here on it is level, so that all of them are at the top for the last chord. */
const LEVEL_FROM = stepAt(CUES[CUES.length - 3].at)

/** How long a spark flies from the window to a stair, and is still to be seen there */
const FLIES = 13
const LANDS = 6

const COLORS = { jump: 0x6fd9c8, slide: 0xffc24d, strike: 0xff6a5c }
const DARK = 0x0c0710
/** The rock in layers: the light of the sky falls on the uppermost. */
const ROCKS = [
  { deep: 0, color: 0x4b3a86 },
  { deep: 30, color: 0x2c2152 },
  { deep: 120, color: 0x1b1433 },
  { deep: 260, color: 0x130e25 },
]
const ROCK = 0x241b44
/** The rock when all of the orchestra plays in it */
const LIT_ROCK = 0x6b2f6e
/** What those look like who nobody has woken yet. */
const ASLEEP = 0x2c2350
/** The tunnel in the mountain, so deep below the way up. */
const TUNNEL = { top: 104, floor: 262 }
/** Where the first of the orchestra marches in it, and how far they are apart. */
const MARCH = { from: 356, apart: 166, size: 1.12 }

/** It gets steeper and steeper, as the piece gets faster. */
const climbAt = (step: number) => HEIGHT * clamp(step / LEVEL_FROM, 0, 1) ** 1.6

/** Each phrase of four bars is a piece of the way, however high it is played. */
const phraseOf = (beat: number) =>
  Math.floor((beat / BEATS_PER_BAR - 1) / 4 + 0.001)
const MIDDLES = new Map<number, number>()
for (let i = 0; i <= phraseOf(BARS * BEATS_PER_BAR); i += 1) {
  const pitches = CUES.flatMap(({ tones }) => tones)
    .filter(({ at }) => phraseOf(at) === i)
    .map((tone) => Math.max(...tone.pitches))
  MIDDLES.set(i, pitches.reduce((a, b) => a + b, 0) / (pitches.length || 1))
}

type Stair = Readonly<{ at: number; high: number; cue: number; order: number }>

/** Each note of the tune is a stair, as high as it sounds among the others. */
const STAIRS: readonly Stair[] = CUES.flatMap(({ tones }, cue) =>
  tones.map(({ at, pitches }, order) => {
    const step = stepAt(at)
    return {
      at: step,
      high:
        climbAt(step) +
        (Math.max(...pitches) - (MIDDLES.get(phraseOf(at)) ?? 0)) * TONE_HEIGHT,
      cue,
      order,
    }
  }),
)

const endOf = (index: number) => STAIRS[index + 1]?.at ?? LENGTH

/** Which stair they are on in each step. It is asked so often that it is kept. */
const STAIR_OF = Array.from({ length: Math.ceil(LENGTH) + 1 }, (_, step) =>
  STAIRS.findLastIndex(({ at }) => at <= step),
)
/** How high the way is at a step. They go up to the next stair just before it. */
const highAt = (step: number) => {
  const index = STAIR_OF[Math.floor(clamp(step, 0, LENGTH))] ?? -1
  const from = STAIRS[index]?.high ?? 0
  const next = STAIRS[index + 1]
  return next
    ? mix(from, next.high, smooth(ramp(step, next.at - 7, next.at)))
    : from
}

/** How near one is, from which bar on: far when all play, near for the whispering */
const VIEWS = [
  { bar: 1, size: 1 },
  { bar: 33, size: 1 },
  { bar: 36, size: 0.7 },
  { bar: 48, size: 0.7 },
  { bar: 50.5, size: 1 },
  { bar: 57, size: 1 },
  { bar: 59, size: 1.2 },
  { bar: 64.5, size: 1.2 },
  { bar: 67, size: 0.72 },
  { bar: 72, size: 0.72 },
  { bar: 75, size: 1 },
] as const
const viewAt = (beat: number) => {
  const bar = beat / BEATS_PER_BAR + 1
  const i = Math.max(
    0,
    VIEWS.findLastIndex((each) => each.bar <= bar),
  )
  const next = VIEWS[i + 1]
  return next
    ? mix(VIEWS[i].size, next.size, smooth(ramp(bar, VIEWS[i].bar, next.bar)))
    : VIEWS[i].size
}
/** Below all that can be seen, from however far away */
const DEPTHS = 1500
/** For how long one sees which way they went, in steps */
const TRAIL = 80

/** The sky from the night to the morning, at the top and at the bottom. */
const SKIES = [
  { high: 0x15143f, low: 0x553a8c },
  { high: 0x2b2670, low: 0xb85a92 },
  { high: 0x3a58a8, low: 0xff9a6e },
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

/** From which share of the piece on the moon is there */
const MOON_FROM = WINDOW_CLOSES / LENGTH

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
    // Its beginning is seen again behind its end.
    const count = PEAKS + Math.ceil((FIELD.width + 2 * MARGIN) / PEAK_WIDTH)
    for (let i = 0; i <= count; i += 1) {
      points.push(
        -MARGIN + i * PEAK_WIDTH,
        (i % 2) * (60 + 40 * layer) + 90 * scatter(i % PEAKS, layer + 11),
      )
    }
    range.poly([...points, -MARGIN + count * PEAK_WIDTH, 1400]).fill(0xffffff)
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
      // It is there once the window has closed, and goes down while they climb.
      const risen = Math.max(0, share - MOON_FROM)
      moon.position.set(WINDOW.x + 200 * risen, WINDOW.y + 900 * risen ** 1.3)
      moon.scale.set(overshoot(ramp(risen, 0, 0.004)))
      moon.visible = risen > 0 && share < 0.6
      sun.visible = share > 0.95 && out > 0
      sun.position.set(TOP.x, mix(700, TOP.y - 10, out))
      ranges.forEach((range, layer) => {
        range.x = -((time * (0.05 + 0.05 * layer)) % (PEAKS * PEAK_WIDTH))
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
const drawFace = (
  graphics: Graphics,
  hasSpoon: boolean,
  time: number,
  /** From 0 to 1, as he can't help liking what he heard */
  yields: number,
) => {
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
    const slant = hasSpoon ? -6 : mix(14, -5, yields)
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
      .moveTo(-58, mix(78, 62, yields))
      .quadraticCurveTo(0, mix(42, 104, yields), 58, mix(78, 58, yields))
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
  const march = new Container()
  /** All that comes nearer and goes further away */
  const stage = new Container()
  const seen = { left: -MARGIN, right: RIGHT }
  const glow = createLights(false)
  const orchestra = createPlaying()
  /** Outside, and with all of the light there is. */
  const palette = paletteAt(BARS + 1, 1)
  const face = new Graphics()
  face.scale.set(0.72)
  face.position.set(TOP.x + 6, 530)
  const lights = new Graphics()
  const band = createBand()
  const runner = createRunner()
  const figure = new Container()
  const bird = createBird()
  figure.addChild(runner.graphics)
  const company = new Container()
  const players = PARTS.map(({ name, joins }) => ({
    ...createMarcher(name),
    joins: stepAt(joins),
  }))
  const marchers = PARTS.map(({ name, joins }) => {
    const marcher = createMarcher(name)
    marcher.graphics.scale.set(MARCH.size)
    march.addChild(marcher.graphics)
    return { ...marcher, name, joins: stepAt(joins) }
  })
  // So that what is written there can be read
  const veil = new Graphics()
    .rect(-MARGIN, -MARGIN, RIGHT + 2 * MARGIN, 520)
    .fill(
      new FillGradient({
        type: "linear",
        start: { x: 0, y: 0 },
        end: { x: 0, y: 1 },
        colorStops: [
          { offset: 0, color: "rgba(18,16,56,0.75)" },
          { offset: 0.66, color: "rgba(18,16,56,0.62)" },
          { offset: 1, color: "rgba(18,16,56,0)" },
        ],
      }),
    )
  /** What flies from the one in the window to the stair that they light */
  const sparks = new Graphics()
  container.addChild(
    sky.container,
    glow.sky,
    veil,
    stage,
    face,
    glow.air,
    company,
    sparks,
  )

  const trail = new Graphics()
  stage.addChild(
    choir,
    rock,
    lights,
    march,
    trail,
    band.container,
    figure,
    band.front,
    bird.graphics,
  )

  /** When each stair was lit, or null. */
  const litAt = STAIRS.map(({ at, cue, order }) => {
    const dodge = state.dodges[cue]
    if (!dodge || dodge.isHit) return null
    return order === 0 ? dodge.at : Math.max(at, dodge.at)
  })
  // A leap brings its later notes with it, so they aren't in order.
  const written = state.notes
    .filter(({ isWritten }) => isWritten)
    .toSorted((a, b) => a.at - b.at)
  let sounded = 0

  const leaps = state.dodges.flatMap(({ cue, at, isHit }) => {
    const { action, until } = CUES[cue]
    return action === "jump" && !isHit
      ? [{ from: at, until: stepAt(until) }]
      : []
  })
  /** How high the runner's way is: over the stairs in one arc, not along them */
  const wayOf = (step: number) => {
    const leap = leaps.find(({ from, until }) => from <= step && step < until)
    if (!leap) return highAt(step)
    const share = (step - leap.from) / (leap.until - leap.from)
    return mix(highAt(leap.from), highAt(leap.until), share)
  }

  /** What they did at that moment. */
  const lostAt = (now: number) =>
    losses.findLast((each) => each.from <= now)?.lost ?? 0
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
    return {
      ...state,
      steps: now,
      body: moveOf(false),
      flair: moveOf(true),
      next: dodges.length,
      dodges,
      lost: lostAt(now),
      shown: null,
      end: null,
      replay: null,
      overAt: null,
    }
  }

  const drawMountain = (
    now: number,
    xAt: (step: number) => number,
    yAt: (high: number) => number,
    out: number,
    playing: Playing,
  ) => {
    rock.clear()
    lights.clear()
    const near = 1 - ramp(out, 0, 0.35)
    const first = Math.max(
      0,
      STAIRS.findLastIndex(({ at }) => xAt(at) < seen.left),
    )
    let last = STAIRS.findIndex(({ at }) => xAt(at) > seen.right)
    if (last < 0) last = STAIRS.length
    const outline = [xAt(first === 0 ? -400 : STAIRS[first].at), DEPTHS]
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
      // The other side, where nobody went. From near, the top is wide enough for
      // all of the orchestra to stand under it.
      const top = {
        x: xAt(LENGTH) + 1000 * near,
        y: mix(yAt(climbAt(LENGTH)), yAt(STAIRS[last - 1].high), near),
      }
      for (const [x, y] of [
        [0, 0],
        [40, 60],
        [120, 90],
        [190, 170],
        [300, 210],
        [470, 330],
      ]) {
        outline.push(top.x + x, top.y + y)
      }
      outline.push(top.x + 560, DEPTHS)
    } else outline.push(xAt(STAIRS[last].at), DEPTHS)
    for (const { deep, color } of ROCKS) {
      const down = deep * near
      if (near === 0 && deep > 0) continue
      rock.poly(outline.map((each, i) => (i % 2 === 0 ? each : each + down)))
      rock.fill(mixColors(color, LIT_ROCK, 0.42 * playing.fullness * near))
    }

    if (near > 0) {
      // The tunnel goes up as the way above it does.
      const along: number[] = []
      for (let x = seen.left; x <= seen.right + 70; x += 70) along.push(x)
      const wayAt = (x: number) =>
        yAt(climbAt(now + (x - PLACE.x) / STEP_WIDTH))
      const rough = (x: number, salt: number) =>
        12 * scatter(Math.floor((x + now * STEP_WIDTH) / 70), salt)
      // Always inside of the rock, however far down the tune goes
      const rockAt = (x: number) =>
        yAt(highAt(now + (x - PLACE.x) / STEP_WIDTH)) + 46
      const roof = along.flatMap((x) => [
        x,
        Math.max(wayAt(x) + TUNNEL.top - rough(x, 31), rockAt(x)),
      ])
      const floor = along
        .toReversed()
        .flatMap((x) => [x, Math.max(wayAt(x) + TUNNEL.floor + 8, rockAt(x))])
      rock.poly([...roof, ...floor]).fill({
        color: mixColors(0x140c26, 0x5a1c40, playing.fullness),
        alpha: near,
      })
      for (const [i, { name }] of marchers.entries()) {
        const x = MARCH.from + i * MARCH.apart
        const y = wayAt(x) + TUNNEL.floor - 62
        const is = playing.share[name]
        for (const [size, alpha] of [
          [112, 0.14],
          [82, 0.2],
          [52, 0.26],
        ]) {
          rock.circle(x + 10, y, size * (0.86 + 0.14 * playing.energy[name]))
          rock.fill({
            color: PART_COLORS[name],
            alpha: alpha * is * near * (0.5 + 0.7 * playing.energy[name]),
          })
        }
      }
      rock.moveTo(floor[0], floor[1])
      for (let i = 2; i < floor.length; i += 2) {
        rock.lineTo(floor[i], floor[i + 1])
      }
      rock.stroke({
        width: 7,
        color: mixColors(0x33275c, 0xd98a6a, 0.7 * playing.fullness),
        alpha: near,
      })
      // All who live in there put on a light to listen, one by one.
      for (let i = first; i < last; i += 1) {
        const step = STAIRS[i].at
        const x = xAt(step)
        const deep = TUNNEL.floor + 46 + 250 * scatter(i, 6)
        const y = wayAt(x) + deep
        const isLit = scatter(i, 7) < 0.3 + 0.7 * playing.fullness
        // A window has two halves, or it would be only a hole.
        rock
          .roundRect(x, y, 15, 30, 6)
          .roundRect(x + 19, y, 15, 30, 6)
          .fill({
            color: isLit ? 0xffc65c : DARK,
            alpha: near * (isLit ? 0.85 : 0.6),
          })
        if (isLit && i % 3 === 0) {
          // Someone looks out.
          rock.circle(x + 26, y + 20, 7).fill({ color: ROCK, alpha: near })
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
          .rect(x, y - 2 + 6 * near, wide, 3 * near + 1)
          .fill({ color: 0x4a3d78, alpha: 0.8 })
      }
      // Where they were hit, it has bitten.
      const dodge = state.dodges[cue]
      const isKing = CUES[cue].kind === "king"
      if (order === 0 && !isKing && dodge?.isHit && now >= dodge.at) {
        const size = mix(0.26, 1, near)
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

  /** Which way they jumped and slid, in the colour of the stairs that it lit */
  const drawTrail = (
    now: number,
    xAt: (step: number) => number,
    yAt: (high: number) => number,
    out: number,
  ) => {
    trail.clear()
    trail.visible = out === 0
    if (!trail.visible) return
    for (const { cue, at, isHit } of state.dodges) {
      const { action, until: ends } = CUES[cue]
      const until = stepAt(ends)
      if (isHit || action === "strike" || at > now || until < now - TRAIL) {
        continue
      }
      const from = Math.max(at, now - TRAIL)
      const to = Math.min(until, now)
      const upper: number[] = []
      const lower: number[] = []
      for (let step = from; step <= to; step += 1) {
        const up =
          action === "jump"
            ? 34 +
              drawnHeight(
                jumpHeightAt({ from: at, until, isIdle: false }, step) * SIZE,
              ) /
                SIZE
            : 16
        const y = yAt(wayOf(step)) - up * SIZE
        // It gets thinner as it gets older.
        const thick = 21 * clamp(1 - (now - step) / TRAIL)
        upper.push(xAt(step), y - thick)
        lower.unshift(xAt(step), y + thick)
      }
      if (upper.length < 4) continue
      trail
        .poly([...upper, ...lower])
        .fill({ color: COLORS[action], alpha: 0.62 })
    }
  }

  const drawSparks = (
    now: number,
    xAt: (step: number) => number,
    yAt: (high: number) => number,
    out: number,
  ) => {
    sparks.clear()
    if (now > WINDOW_CLOSES || out > 0) return
    STAIRS.forEach(({ cue }, i) => {
      const lit = litAt[i]
      if (lit === null || now < lit - FLIES || now > lit + LANDS) return
      const flown = (now - lit + FLIES) / FLIES
      const to = { x: xAt(lit) + 30, y: yAt(wayOf(lit)) }
      // It goes up a little first, and then down to them.
      const at = (share: number) => [
        mix(WINDOW_RUNNER.x, to.x, share),
        mix(WINDOW_RUNNER.y, to.y, share ** 2) - 60 * share * (1 - share),
      ]
      const head = clamp(flown)
      const tail = clamp(flown - 0.5)
      const line = Array.from({ length: 9 }, (_, k) =>
        at(mix(head, tail, k / 8)),
      ).flat()
      const color = COLORS[CUES[cue].action]
      if (tail < head) {
        sparks.poly(taper(line, 30)).fill({ color, alpha: 0.75 })
      }
      sparks
        .circle(line[0], line[1], 19)
        .fill(color)
        .circle(line[0], line[1], 9)
        .fill(0xffffff)
    })
  }

  type Singer = Readonly<{
    singer: ReturnType<typeof createSinger>
    size: number
  }>
  const singers = new Map<number, Singer>()
  /** The first stair of each */
  const firsts = CUES.map((_, cue) =>
    STAIRS.findIndex((stair) => stair.cue === cue),
  )
  /** Where each stands: in the middle of their stairs. A chasm has none. */
  const stands = CUES.map(({ tones }, cue) =>
    tones.length === 0 ? null : STAIRS[firsts[cue] + (tones.length >> 1)],
  )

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
    CUES.forEach(({ kind }, cue) => {
      const stand = stands[cue]
      if (!stand) return
      const { at, high } = stand
      // A bit further on, so that the runner isn't before their face as they sing
      const x = xAt(at) + 78
      const isSeen = x > seen.left - MARGIN && x < seen.right + MARGIN
      if (!isSeen) {
        singers.get(cue)?.singer.container.destroy({ children: true })
        singers.delete(cue)
        return
      }
      let each = singers.get(cue)
      if (!each) {
        const singer = createSinger(kind, cue)
        choir.addChildAt(singer.container, 0)
        const room = Math.min(
          at - (stands[cue - 1]?.at ?? -Infinity),
          (stands[cue + 1]?.at ?? Infinity) - at,
        )
        each = {
          singer,
          size: clamp((room * STEP_WIDTH) / 150, 0.72, 1.3),
        }
        singers.set(cue, each)
      }
      const { singer, size } = each
      const dodge = state.dodges[cue]
      const isAwake = dodge !== undefined && now >= dodge.at
      // How long ago the last of its notes was
      const last = litAt
        .slice(firsts[cue], firsts[cue] + CUES[cue].tones.length)
        .findLast((lit) => lit !== null && lit <= now)
      const sings = last == null ? 0 : Math.exp(-(now - last) / 13)
      const laughs = dodge?.isHit === true && isAwake
      const rises = isAwake ? smooth(ramp(now, dodge.at, dodge.at + 8)) : 0
      singer.container.scale.set(
        size * (1 - 0.05 * sings),
        size * (1 + 0.1 * sings),
      )
      singer.container.position.set(x, yAt(high) + mix(34, 4, rises))
      singer.draw({
        awake: mix(0, 1, rises),
        sings,
        laughs,
        look: clamp((PLACE.x - x) / 240, -1, 1),
        night: ASLEEP,
        time: time + cue * 37,
      })
    })
  }

  /** The orchestra marches along below. Who hasn't joined yet still hides it. */
  const drawMarch = (
    now: number,
    beat: number,
    yAt: (high: number) => number,
    out: number,
    playing: Playing,
  ) => {
    march.visible = out < 0.35
    if (!march.visible) return
    march.alpha = 1 - ramp(out, 0, 0.35)
    marchers.forEach(({ graphics, draw, name, joins }, i) => {
      const x = MARCH.from + i * MARCH.apart
      const step = now + (x - PLACE.x) / STEP_WIDTH
      const share = playing.share[name]
      graphics.position.set(x, yAt(climbAt(step)) + TUNNEL.floor + 4)
      draw({
        stride: beat / 2 + i * 0.5,
        energy: share * playing.energy[name],
        count: playing.count[name],
        shows: now >= joins ? 1 : 0,
        shade: 0x3d2f63,
        light: 0.14 + 0.86 * share,
      })
    })
  }

  /**
   * Where someone stands in the end, from 0 to 1: all the way up the stairs, as a
   * choir. Nobody stands in front of the mountain's face.
   */
  const placeInRow = (share: number) => {
    const x = mix(104, TOP.x - (isCaught ? FACE_ROOM + 40 : 128), share)
    const step = (x - FOOT.x) / (STEP_WIDTH * WHOLE)
    return { x, y: FOOT.y - climbAt(step) * WHOLE }
  }

  /** Whoever was in it, and in which order they came */
  const cast = [
    ...new Set(CUES.slice(0, state.dodges.length).map(({ kind }) => kind)),
  ]
    .filter((kind) => kind !== "chasm")
    .map((kind, i, all) => {
      const singer = createSinger(kind, i)
      company.addChild(singer.container)
      const hits = state.dodges.filter(
        ({ cue, isHit }) => isHit && CUES[cue].kind === kind,
      )
      const share = all.length === 1 ? 0.5 : i / (all.length - 1)
      return {
        singer,
        ...placeInRow(share),
        laughs: hits.length,
      }
    })

  // In front of the others
  company.addChild(...players.map(({ graphics }) => graphics))

  /** In the end, all of them come out in front of the mountain, and bow. */
  const drawCompany = (sinceOver: number, time: number, now: number) => {
    company.visible = sinceOver > 90
    if (!company.visible) return
    const comeAt = (i: number) =>
      overshoot(ramp(sinceOver, 100 + i * 6, 122 + i * 6))
    /** They bow one after the other, again and again. */
    const bowAt = (i: number) =>
      Math.max(0, Math.sin((sinceOver - 200) * 0.045 - i * 0.42)) ** 4 *
      ramp(sinceOver, 190, 230)
    cast.forEach(({ singer, x, y, laughs }, i) => {
      const bow = bowAt(i)
      const size = 0.52 * comeAt(i)
      singer.container.position.set(x, y + 4)
      singer.container.scale.set(
        size * (1 + 0.1 * bow),
        size * (1 - 0.24 * bow),
      )
      singer.draw({
        awake: 1,
        // The last chord still rings.
        sings: isCaught ? 0 : 0.7 * (1 - ramp(sinceOver, 190, 330)),
        laughs: isCaught && laughs > 0 && bow < 0.1,
        look: clamp((TOP.x - x) / 400, -1, 1),
        night: ASLEEP,
        time: time + i * 37,
      })
    })
    const joined = players.filter(({ joins }) => joins <= now)
    joined.forEach(({ graphics, draw }, i) => {
      const bow = bowAt(i * 2 + 1)
      const x = 836 + (i - (joined.length - 1) / 2) * 148
      graphics.position.set(x, mix(980, 716, comeAt(i * 2 + 3)))
      graphics.scale.set(0.8, 0.8 * (1 - 0.2 * bow))
      draw({
        stride: 0.12,
        energy: 0,
        count: 0,
        shows: 1,
        shade: ASLEEP,
        light: 1,
      })
    })
  }

  let isSettled = false
  return {
    container,
    sky: sky.container,
    stateAt,
    /** `now` is how many steps of the run have been heard again. */
    draw(now: number, time: number, sinceOver: number) {
      const out = smooth(ramp(sinceOver, 0, 150))
      const high = wayOf(now)
      const beat = beatAt(now)
      const view = mix(viewAt(beat), 1, ramp(out, 0, 0.35))
      stage.scale.set(view)
      stage.position.set(PLACE.x * (1 - view), PLACE.y * (1 - view))
      seen.left = PLACE.x - (PLACE.x + MARGIN) / view
      seen.right = PLACE.x + (RIGHT - PLACE.x) / view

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
      const members = bandOf(stateAt(now))
      const playing = orchestra.update(members, time)
      if (!isSettled) drawMountain(now, xAt, yAt, out, playing)
      drawChoir(now, time, xAt, yAt, out)
      drawMarch(now, beat, yAt, out, playing)
      drawTrail(now, xAt, yAt, out)
      drawSparks(now, xAt, yAt, out)
      isSettled = out === 1
      const reads = smooth(ramp(sinceOver, 120, 200))
      veil.alpha = reads
      drawCompany(sinceOver, time, now)
      face.visible = out > 0
      face.alpha = ramp(out, 0.97, 1)
      const yields = smooth(ramp(sinceOver, 230, 290))
      if (out > 0.97) drawFace(face, isCaught, time, yields)

      // Once they are caught, there is nobody left to show, for a while.
      const isGone = isCaught && now >= ended
      figure.visible = !isGone || sinceOver > COMES_DOWN
      const cheer = isCaught ? 0 : ramp(now, LENGTH - 60, LENGTH)
      const height = runner.draw(
        stateAt(now),
        now,
        beat / 2,
        clamp(share * 1.4),
        { beat: time / 40, share: cheer },
      )
      bird.sit(isCaught ? 0 : sinceOver - BIRD_COMES, SHOULDER)
      const size = mix(SIZE, 0.68, out)
      figure.scale.set(size)
      // The highest leap stays on the screen.
      figure.position.set(
        place.x,
        yAt(high) + height * size - drawnHeight(height * size),
      )

      if (isGone && figure.visible) {
        // He was only thrown up very high, and has plans already.
        const falls = ramp(sinceOver, COMES_DOWN, COMES_DOWN + 26)
        const lands = ramp(sinceOver, COMES_DOWN + 26, COMES_DOWN + 40)
        figure.position.set(TOP.x, mix(-160, TOP.y + 16, falls ** 1.6))
        runner.act(
          falls < 1 ? "tumbles" : "sits",
          time,
          {
            spin: falls < 1 ? 9 * (1 - falls) : 0,
            squash: 0.5 * Math.sin(Math.PI * lands),
            isHurt: lands < 1,
          },
          { holds: "fork", hasHat: false, isGlad: sinceOver > COMES_DOWN + 90 },
        )
      }

      for (; sounded < written.length; sounded += 1) {
        if (written[sounded].at > now) break
        band.sound(written[sounded].voice, written[sounded].force)
        orchestra.sound(written[sounded].voice, written[sounded].force)
      }
      glow.sky.alpha = 1 - out
      glow.air.alpha = 1 - out
      if (out < 1) {
        glow.draw(now * STEP_WIDTH * 0.4, beat, palette, playing, 0)
      }
      // From near, one sees who they are.
      band.container.visible = figure.visible && out > 0.3
      // Whoever fell from the sky is found by his lights once he sits there.
      band.container.alpha = isGone
        ? ramp(sinceOver, COMES_DOWN + 40, COMES_DOWN + 70)
        : ramp(out, 0.3, 0.6)
      band.front.visible = band.container.visible
      band.front.alpha = band.container.alpha
      band.draw(
        members,
        {
          x: figure.x - 90 * reads,
          y: figure.y - (isGone ? 0 : height * size) + 84 * reads,
        },
        time,
        time / 40,
      )
    },
  }
}
