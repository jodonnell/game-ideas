import { Container, FillGradient, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { CUES } from "../sim/course"
import { bandOf, type State } from "../sim/rules"
import { BARS, BEATS_PER_BAR, PARTS } from "../sim/score"
import { beatAt, stepAt } from "../sim/tempo"
import { createBand } from "./band"
import { createLights } from "./lights"
import { mixColors, paletteAt } from "./palette"
import { DANGER, MARGIN, RIGHT } from "./place"
import { createMarcher } from "./marchers"
import { createPlaying, PART_COLORS, type Playing } from "./playing"
import { createRunner } from "./runner"
import { createSinger } from "./singers"
import { clamp, mix, overshoot, ramp, scatter, smooth } from "./shapes"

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
/** How much of the last row its face needs to each side */
const FACE_ROOM = 165
const WHOLE = (TOP.x - FOOT.x) / (LENGTH * STEP_WIDTH)
const HEIGHT = (FOOT.y - TOP.y) / WHOLE
/** From here on it is level, so that all of them are at the top for the last chord. */
const LEVEL_FROM = stepAt(CUES[CUES.length - 3].at)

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
  const march = new Container()
  const glow = createLights()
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
  container.addChild(
    sky.container,
    glow.sky,
    choir,
    rock,
    march,
    face,
    lights,
    band.container,
    figure,
    glow.air,
    company,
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
    playing: Playing,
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
      outline.push(top.x + 560, 900)
    } else outline.push(xAt(STAIRS[last].at), 900)
    for (const { deep, color } of ROCKS) {
      const down = deep * near
      if (near === 0 && deep > 0 && color !== ROCK) continue
      rock.poly(outline.map((each, i) => (i % 2 === 0 ? each : each + down)))
      rock.fill(mixColors(color, LIT_ROCK, 0.42 * playing.fullness * near))
    }

    if (near > 0) {
      // The tunnel goes up as the way above it does.
      const along: number[] = []
      for (let x = -MARGIN; x <= RIGHT; x += 70) along.push(x)
      const wayAt = (x: number) =>
        yAt(climbAt(now + (x - PLACE.x) / STEP_WIDTH))
      const rough = (x: number, salt: number) =>
        12 * scatter(Math.floor((x + now * STEP_WIDTH) / 70), salt)
      const roof = along.flatMap((x) => [
        x,
        wayAt(x) + TUNNEL.top - rough(x, 31),
      ])
      const floor = along
        .toReversed()
        .flatMap((x) => [x, wayAt(x) + TUNNEL.floor + 8])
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
        rock.roundRect(x, y, 22, 30, 10).fill({
          color: isLit ? 0xffc65c : DARK,
          alpha: near * (isLit ? 0.85 : 0.6),
        })
        if (isLit && i % 3 === 0) {
          // Someone looks out.
          rock.circle(x + 11, y + 20, 8).fill({ color: ROCK, alpha: near })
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
      const x = xAt(at) + 30
      const isSeen = x > -2 * MARGIN && x < RIGHT + MARGIN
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
   * Where someone stands in the last row, from 0 to 1. Once the mountain has its
   * spoon back, nobody stands in front of its face: it is chewing on it.
   */
  const placeInRow = (share: number) => {
    const from = 80
    const to = FIELD.width - from
    if (!isCaught) return mix(from, to, share)
    const x = mix(from, to - 2 * FACE_ROOM, share)
    return x < TOP.x - FACE_ROOM ? x : x + 2 * FACE_ROOM
  }

  /** Whoever was in it, and in which order they came */
  const cast = [
    ...new Set(CUES.slice(0, state.dodges.length).map(({ kind }) => kind)),
  ]
    .filter((kind) => kind !== "chasm")
    .map((kind, i, all) => {
      const singer = createSinger(kind, i)
      singer.container.scale.set(0.7)
      company.addChild(singer.container)
      const hits = state.dodges.filter(
        ({ cue, isHit }) => isHit && CUES[cue].kind === kind,
      )
      const share = all.length === 1 ? 0.5 : i / (all.length - 1)
      return {
        singer,
        x: placeInRow(share),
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
    cast.forEach(({ singer, x, laughs }, i) => {
      const bow = bowAt(i)
      singer.container.position.set(x, mix(930, 676, comeAt(i)) + 8 * bow)
      singer.container.scale.set(0.7 * (1 + 0.1 * bow), 0.7 * (1 - 0.24 * bow))
      singer.draw({
        awake: 1,
        sings: 0,
        laughs: isCaught && laughs > 0 && bow < 0.1,
        look: clamp((TOP.x - x) / 400, -1, 1),
        night: ASLEEP,
        time: time + i * 37,
      })
    })
    const joined = players.filter(({ joins }) => joins <= now)
    joined.forEach(({ graphics, draw }, i) => {
      const bow = bowAt(i * 2 + 1)
      const [middle, room] = isCaught
        ? [(TOP.x - FACE_ROOM) / 2 + 20, TOP.x - FACE_ROOM - 90]
        : [FIELD.width / 2, FIELD.width]
      const apart = Math.min(196, room / joined.length)
      const x = middle + (i - (joined.length - 1) / 2) * apart
      graphics.position.set(x, mix(980, 726, comeAt(i * 2 + 3)))
      graphics.scale.set(0.94, 0.94 * (1 - 0.2 * bow))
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
      const lost = losses.findLast((each) => each.from <= now)?.lost ?? 0
      const members = bandOf({ ...state, steps: now, lost })
      const playing = orchestra.update(members, time)
      if (!isSettled) drawMountain(now, xAt, yAt, out, playing)
      drawChoir(now, time, xAt, yAt, out)
      drawMarch(now, beat, yAt, out, playing)
      isSettled = out === 1
      drawCompany(isBack ? sinceOver : 0, time, now)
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
      // The highest leap stays on the screen.
      figure.position.set(place.x, yAt(high) + Math.max(0, height * size - 165))

      for (; isBack && sounded < written.length; sounded += 1) {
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
      band.container.alpha = ramp(out, 0.3, 0.6)
      band.draw(
        members,
        { x: place.x, y: figure.y - height * size },
        time,
        time / 40,
        isBack,
      )
    },
  }
}
