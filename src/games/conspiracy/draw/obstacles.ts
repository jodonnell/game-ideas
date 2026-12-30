import { Container, Graphics } from "pixi.js"
import { CUES, type Cue } from "../sim/course"
import type { State } from "../sim/rules"
import { beatAt } from "../sim/tempo"
import { mixColors, type paletteAt } from "./palette"
import { BEAT_WIDTH, GROUND, MARGIN, MET_AT, RUNNER_X } from "./place"
import {
  clamp,
  cut,
  mix,
  overshoot,
  pulse,
  ramp,
  scatter,
  smooth,
} from "./shapes"
import { createTroll } from "./troll"

type Palette = ReturnType<typeof paletteAt>

type Moment = Readonly<{
  beat: number
  camera: number
  palette: Palette
  state: State
}>

export type Obstacle = Readonly<{
  container: Container
  draw: (moment: Moment) => void
}>

const DARK = 0x0c0710
const WHITE = 0xffffff
const TONGUE = 0xd8364a
const GUMS = 0x7a1230
/** The room under a brow, for someone who slides. */
const CLEARANCE = 76

/** The beat at which a cue was answered, or null if it wasn't. */
const answeredAt = ({ dodges }: State, index: number): number | null => {
  const dodge = dodges[index]
  return dodge && !dodge.isHit ? beatAt(dodge.at) : null
}

/** They look at each other for a while, before they look at the runner. */
const isWithFriends = (beat: number, until: number) =>
  beat < until && beat % 4 < 2.5

/** The ground yawns. It snaps shut as the runner lands on the other side. */
const createMouth = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const graphics = new Graphics()
  const eyes = [0, 1].map((i) => {
    const eye = new Graphics()
      .circle(0, 0, 17)
      .fill(DARK)
      .circle(0, 0, 14)
      .fill(WHITE)
    const pupil = new Graphics().circle(0, 0, 6).fill(DARK)
    const lid = new Graphics().rect(-17, -18, 34, 18).fill(WHITE)
    const mask = new Graphics().circle(0, 0, 15).fill(WHITE)
    lid.mask = mask
    const all = new Container()
    all.addChild(eye, pupil, mask, lid)
    all.position.set(i * 36, -16 - i * 5)
    return { all, eye, pupil, lid }
  })
  const face = new Container()
  face.addChild(...eyes.map(({ all }) => all))
  container.addChild(graphics, face)

  const from = (MET_AT[index] + 0.1) * BEAT_WIDTH
  const to = (Math.min(cue.until, cue.at + 2.4) - 0.22) * BEAT_WIDTH
  const middle = (from + to) / 2
  const widest = (to - from) / 2
  const teeth = Math.round(widest / 21)

  return {
    container,
    draw({ beat, camera, palette }) {
      container.x = middle - camera
      const yawn = smooth(ramp(beat, cue.at - 4.2, cue.at - 3.2))
      const shut = ramp(beat, cue.until - 0.12, cue.until + 0.06)
      const chewing = 0.06 * pulse(beat) * (1 - shut)
      const open = (0.4 + 0.6 * overshoot(yawn) + chewing) * (1 - shut)
      const half = mix(widest * 0.94, widest * (0.9 + 0.1 * yawn), 1 - shut)
      const deep = 20 + 125 * open
      const lip = GROUND + 1
      const skin = mixColors(palette.ground, palette.rim, 0.32)

      graphics.clear()
      // The lips bulge out of the ground.
      graphics
        .moveTo(-half - 34, lip + 6)
        .quadraticCurveTo(-half - 14, lip - 20, -half + 6, lip + 2)
        .lineTo(half - 6, lip + 2)
        .quadraticCurveTo(half + 14, lip - 24, half + 44, lip + 6)
        .lineTo(half + 20, lip + deep * 0.9)
        .quadraticCurveTo(
          0,
          lip + deep * 1.35 + 26,
          -half - 16,
          lip + deep * 0.8,
        )
        .closePath()
        .fill(skin)
      graphics
        .moveTo(-half, lip)
        .quadraticCurveTo(-half * 0.95, lip + deep, 0, lip + deep)
        .quadraticCurveTo(half * 0.95, lip + deep, half, lip)
        .closePath()
        .fill(GUMS)
      graphics
        .moveTo(-half * 0.86, lip)
        .quadraticCurveTo(-half * 0.8, lip + deep * 0.86, 0, lip + deep * 0.88)
        .quadraticCurveTo(half * 0.8, lip + deep * 0.86, half * 0.86, lip)
        .closePath()
        .fill(DARK)
      if (open > 0.2) {
        const wag = 0.16 * half * Math.sin(beat * Math.PI)
        graphics
          .ellipse(wag, lip + deep * 0.78, half * 0.42, deep * 0.15)
          .fill(TONGUE)
          .ellipse(
            wag - half * 0.06,
            lip + deep * 0.74,
            half * 0.26,
            deep * 0.05,
          )
          .fill(0xf0697a)
      }
      // Rows of teeth stick out of the ground, and mesh when it bites.
      for (const side of [-1, 1]) {
        for (let i = 0; i < teeth; i += 1) {
          const share = (i + 0.5) / teeth
          const x = side * half * (1 - share * mix(0.34, 0.98, shut))
          const high = (30 + 12 * scatter(index, i)) * (1 - 0.45 * share)
          const base = lip + deep * Math.sin(share * 1.2) * 0.5 * (1 - shut)
          const lean = -side * 9 * (1 - shut)
          graphics.poly([
            x - 10,
            base + 8,
            x + 10,
            base + 8,
            x + lean,
            base - high * mix(0.75, 1.1, open + shut),
          ])
        }
      }
      graphics.fill(0xfff3d8).stroke({ width: 2, color: DARK, alpha: 0.5 })

      face.x = half + 14
      face.y = lip - 6 - 7 * pulse(beat)
      const isLooking = beat < cue.until
      const isPlotting = isWithFriends(beat, cue.at - 3)
      for (const { pupil, lid } of eyes) {
        const away = RUNNER_X - (container.x + face.x)
        pupil.x = isPlotting ? 8 : clamp(away / 40, -7, 7)
        pupil.y = isLooking ? 0 : 3
        lid.tint = skin
        // Half closed while it waits, and squeezed as it bites on nothing
        lid.scale.y = mix(mix(1.9, 0.75, yawn), 2, shut)
      }
    },
  }
}

/** Something heavy with a bad temper comes down from the roof. */
const createBrow = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const from = (MET_AT[index] + 0.16) * BEAT_WIDTH
  const to = (cue.until - 0.12) * BEAT_WIDTH
  const width = Math.max(110, to - from)
  const isFist = cue.until - cue.at < 2
  const tall = GROUND - CLEARANCE + MARGIN + 60

  const rock = new Graphics()
  const light = new Graphics()
  /** Light falls on what comes down first, so that it can be seen from afar. */
  const edge = new Graphics()
  if (isFist) {
    const arm = width * 0.3
    rock
      .poly(
        cut(
          [
            { x: width / 2 - arm, y: -tall },
            { x: width / 2 - arm * 0.8, y: -120 },
            { x: width / 2 + arm * 0.8, y: -120 },
            { x: width / 2 + arm, y: -tall },
          ],
          12,
          index,
        ),
      )
      .roundRect(-6, -140, width + 12, 112, 34)
      .fill(WHITE)
    const finger = (width + 12) / 4
    for (let i = 0; i < 4; i += 1) {
      const x = -6 + i * finger
      rock.roundRect(x + 2, -78, finger - 4, 78 + (i % 2) * 5, 15)
      light.roundRect(x + 7, -20, finger - 14, 13, 6)
      light.poly([x, -70, x + 4, -70, x + 3, -22])
      edge.roundRect(x + 6, -5 + (i % 2) * 5, finger - 12, 6, 3)
    }
    rock.fill(WHITE)
    light.fill(WHITE)
    edge.fill(WHITE)
  } else {
    const points = Array.from({ length: 8 }, (_, i) => ({
      x: (i * width) / 7,
      y: i % 2 === 0 ? 0 : -15 - 10 * scatter(index, i),
    }))
    rock
      .poly([
        ...cut(
          [
            { x: width + 46, y: -tall },
            { x: -46, y: -tall },
            { x: -30, y: -200 },
            { x: -16, y: -70 },
          ],
          16,
          index,
        ),
        ...points.flatMap(({ x, y }) => [x, y]),
        width + 22,
        -90,
      ])
      .fill(WHITE)
    edge.moveTo(-28, -190).lineTo(-14, -70).lineTo(points[0].x, points[0].y)
    for (const { x, y } of points.slice(1)) edge.lineTo(x, y)
    edge.stroke({ width: 7, color: WHITE, cap: "round", join: "round" })
    for (let i = 0; i < 6; i += 1) {
      const x = 20 + (i * width) / 6
      light.poly([x, -205 - 22 * scatter(index, i), x + 7, -330, x + 13, -200])
    }
    light.fill(WHITE)
  }

  const eyeY = isFist ? -104 : -120
  const apart = isFist ? 24 : Math.min(62, width * 0.24)
  const eyeX = isFist ? width / 2 : width * 0.4
  const face = new Graphics()
  const pupils = new Graphics()
  container.addChild(rock, light, edge, face, pupils)

  return {
    container,
    draw({ beat, camera, palette }) {
      const fall = ramp(beat, cue.at - 3.25, cue.at - 3)
      const leave = smooth(ramp(beat, cue.until + 0.35, cue.until + 1.6))
      const bounce = Math.sin(Math.PI * ramp(beat, cue.at - 3, cue.at - 2.6))
      container.x = from - camera
      container.y =
        GROUND -
        CLEARANCE -
        mix(250, 0, fall ** 2) -
        14 * bounce -
        420 * leave -
        5 * pulse(beat)
      const skin = mixColors(palette.ground, palette.near, 0.6)
      rock.tint = skin
      light.tint = mixColors(skin, palette.rim, 0.55)
      edge.tint = palette.rim

      const isAngry = beat < cue.until
      const size = isFist ? 12 : 19
      face.clear()
      pupils.clear()
      for (const side of [-1, 1]) {
        const x = eyeX + side * apart
        face
          .ellipse(x, eyeY, size, size * (isAngry ? 0.72 : 1))
          .fill(palette.glow)
        const away = RUNNER_X - (container.x + x)
        pupils
          .ellipse(
            x +
              (isWithFriends(beat, cue.at - 3)
                ? size * 0.5
                : clamp(away / 30, -size * 0.45, size * 0.45)),
            eyeY + size * 0.2,
            size * 0.36,
            size * 0.5,
          )
          .fill(DARK)
        const slant = isAngry ? side * -9 : side * 5
        pupils
          .moveTo(x - size * 1.5, eyeY - size * 0.8 - slant)
          .lineTo(x + size * 1.5, eyeY - size * 0.8 + slant)
          .stroke({ width: size * 0.9, color: skin, cap: "round" })
      }
      if (!isFist) {
        // It grinds its teeth in time.
        const gape = 10 + 9 * pulse(beat)
        face
          .roundRect(eyeX - apart * 1.1, -66, apart * 2.2, gape + 8, 6)
          .fill(DARK)
        for (let i = 0; i < 6; i += 1) {
          const x = eyeX - apart * 1.1 + 4 + (i * (apart * 2.2 - 8)) / 6
          face.rect(x + 1, -64, (apart * 2.2 - 8) / 6 - 3, 9)
          face.rect(x + 1, -66 + gape, (apart * 2.2 - 8) / 6 - 3, 6)
        }
        face.fill(0xfff3d8)
      }
    },
  }
}

const POTS = [0xc8643c, 0x4f8f8a, 0xa98bd0]

/** What is thrown: crockery, and small things that would rather not be. */
const drawMissile = (index: number, radius: number, isRock: boolean) => {
  const graphics = new Graphics()
  if (isRock) {
    const around = Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 9) * 2 * Math.PI
      const far = radius * (0.88 + 0.24 * scatter(index, i))
      return { x: Math.cos(angle) * far, y: Math.sin(angle) * far }
    })
    graphics
      .poly(cut(around, 4, index, 60))
      .fill(0x6a5d78)
      .stroke({ width: 4, color: DARK, join: "round" })
    for (const side of [-1, 1]) {
      const x = side * radius * 0.36
      graphics
        .circle(x, -radius * 0.1, radius * 0.24)
        .fill(0xffe27a)
        .circle(x - radius * 0.08, -radius * 0.06, radius * 0.11)
        .fill(DARK)
        .moveTo(x - radius * 0.3, -radius * (0.34 - side * 0.12))
        .lineTo(x + radius * 0.3, -radius * (0.34 + side * 0.12))
        .stroke({ width: radius * 0.14, color: DARK, cap: "round" })
    }
    graphics
      .poly([
        -radius * 0.5,
        radius * 0.34,
        radius * 0.5,
        radius * 0.3,
        radius * 0.3,
        radius * 0.64,
        -radius * 0.32,
        radius * 0.62,
      ])
      .fill(DARK)
    return graphics
  }
  const color = POTS[index % POTS.length]
  return graphics
    .ellipse(0, 0, radius, radius * 0.92)
    .fill(color)
    .stroke({ width: 4, color: DARK })
    .rect(-radius * 0.62, -radius * 1.14, radius * 1.24, radius * 0.36)
    .fill(color)
    .stroke({ width: 4, color: DARK, join: "round" })
    .moveTo(-radius * 0.86, radius * 0.1)
    .lineTo(-radius * 0.43, -radius * 0.14)
    .lineTo(0, radius * 0.1)
    .lineTo(radius * 0.43, -radius * 0.14)
    .lineTo(radius * 0.86, radius * 0.1)
    .stroke({ width: 4, color: 0xfff3d8, join: "round" })
}

type Place = Readonly<{ x: number; y: number }>
const arc = (from: Place, to: Place, share: number, high: number): Place => ({
  x: mix(from.x, to.x, share),
  y: mix(from.y, to.y, share) - high * 4 * share * (1 - share),
})

/** Where the spoon meets what is thrown. */
const REACH = 88
const CHEST = GROUND - 78

/**
 * A troll is let down on a rope, and throws something. Struck back, it bounces off
 * the roof and then off the one who threw it, in time with what the strike plays.
 */
const createThrower = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const isRock = index % 3 === 2 || cue.at > 200
  const troll = createTroll(index + 3)
  const rope = new Graphics()
    .moveTo(0, -620)
    .lineTo(0, -30)
    .stroke({ width: 7, color: DARK })
  const bucket = new Graphics()
    .poly([-58, -18, 58, -18, 44, 44, -44, 44])
    .fill(0x6b4226)
    .stroke({ width: 5, color: DARK, join: "round" })
    .rect(-61, -24, 122, 13)
    .fill(0xb9793f)
    .stroke({ width: 4, color: DARK })
  const missile = drawMissile(index, 27, isRock)
  const gondola = new Container()
  troll.container.scale.set(0.82)
  gondola.addChild(rope, troll.container, bucket)
  container.addChild(gondola, missile)

  const stand: Place = {
    x: (cue.at + 2.75) * BEAT_WIDTH,
    y: GROUND - 262 - 40 * scatter(index, 3),
  }
  const hands: Place = { x: stand.x - 8, y: stand.y - 112 }
  const thrown = cue.at - 1.75
  const meets: Place = { x: cue.at * BEAT_WIDTH + REACH, y: CHEST }
  const strikes: Place = {
    x: MET_AT[index] * BEAT_WIDTH + 12,
    y: CHEST + 8,
  }

  return {
    container,
    draw({ beat, camera, palette, state }) {
      container.x = -camera
      const hit = answeredAt(state, index)
      const bonked = cue.at + 1
      const isBonked = hit !== null && beat >= bonked
      const down = overshoot(ramp(beat, cue.at - 5, cue.at - 4.1))
      const away = smooth(ramp(beat, cue.at + 1.4, cue.at + 2.3))
      const home = stand
      gondola.position.set(home.x, home.y - 420 * (1 - down) - 520 * away)
      const wobble = isBonked ? 0.32 * Math.exp(-1.3 * (beat - bonked)) : 0.03
      gondola.rotation = wobble * Math.sin((beat - cue.at) * Math.PI * 2)
      troll.look({
        at: { x: camera + RUNNER_X - home.x, y: 200 },
        open: isBonked ? 0.1 : 1,
        color: mixColors(palette.near, palette.rim, 0.42),
        glow: palette.glow,
      })
      const throws = ramp(beat, thrown - 0.1, thrown + 0.2)
      troll.raise(mix(1, 0.1, throws))
      troll.container.y = 20 - 8 * pulse(beat) * (1 - throws)
      troll.say(isBonked ? 1.8 : 0.6 + 0.7 * throws)

      let place: Place
      let angle = 0
      if (beat < thrown) {
        place = {
          x: hands.x,
          y: hands.y - 420 * (1 - down) - 9 * pulse(beat),
        }
      } else if (hit === null) {
        const share = (beat - thrown) / (cue.at - thrown)
        const last = ramp(beat, cue.at, MET_AT[index])
        place =
          share < 1
            ? arc(hands, meets, share, 26)
            : arc(meets, strikes, last, 0)
        const gone = Math.max(0, beat - MET_AT[index])
        if (gone > 0) {
          place = {
            x: strikes.x + gone * 90,
            y: strikes.y - 260 * gone * (1 - 1.6 * gone),
          }
        }
        angle = -share * 5
      } else {
        const struck: Place = {
          x: hit * BEAT_WIDTH + REACH,
          y: CHEST,
        }
        const roof: Place = { x: mix(struck.x, home.x, 0.55), y: 70 }
        const head: Place = { x: home.x - 20, y: home.y - 74 }
        const first = ramp(beat, hit, cue.at + 0.5)
        const second = ramp(beat, cue.at + 0.5, bonked)
        const after = Math.max(0, beat - bonked)
        place =
          first < 1 ? arc(struck, roof, first, 0) : arc(roof, head, second, 0)
        if (after > 0) {
          place = {
            x: head.x - 70 * after,
            y: head.y - 190 * after + 420 * after * after,
          }
        }
        angle = (beat - hit) * 11
      }
      missile.position.set(place.x, place.y)
      missile.rotation = angle
      missile.visible = place.y < GROUND + 200
    },
  }
}

/** The king throws his own halls at them, as he has nothing else left. */
const createBoulder = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const isFlurry = cue.at >= 332
  const radius = isFlurry ? 34 : 62
  const rock = drawMissile(index, radius, true)
  container.addChild(rock)
  const lasts = isFlurry ? 3 : 2.6
  const from: Place = {
    x: (cue.at + 5) * BEAT_WIDTH,
    y: isFlurry ? 250 + 60 * scatter(index) : 120,
  }
  const meets: Place = {
    x: cue.at * BEAT_WIDTH + REACH + radius * 0.4,
    y: CHEST - radius * 0.2,
  }
  return {
    container,
    draw({ beat, camera, state }) {
      container.x = -camera
      const hit = answeredAt(state, index)
      const share = (beat - cue.at + lasts) / lasts
      rock.visible = share > 0 && (hit === null || isFlurry)
      if (hit === null) {
        const place = arc(from, meets, Math.max(0, share), isFlurry ? 90 : 60)
        rock.position.set(
          place.x,
          share > 1 ? CHEST + (share - 1) * 300 : place.y,
        )
        rock.rotation = -share * 7
      } else {
        const after = beat - hit
        rock.position.set(
          meets.x + after * 900,
          meets.y - after * (260 + 300 * scatter(index)),
        )
        rock.rotation = after * 14
      }
      const grows = isFlurry ? 1 : mix(0.4, 1, clamp(share))
      rock.scale.set(grows)
    },
  }
}

/** At the end, the floor of the whole hall falls away. */
const createChasm = (cue: Cue, index: number): Obstacle => {
  const container = new Container()
  const from = (MET_AT[index] + 0.15) * BEAT_WIDTH
  const to = (cue.until - 0.25) * BEAT_WIDTH
  const hole = new Graphics()
    .poly(
      cut(
        [
          { x: from, y: GROUND - 6 },
          { x: from + 60, y: 960 },
          { x: to - 60, y: 960 },
          { x: to, y: GROUND - 6 },
        ],
        34,
        index,
        50,
      ),
    )
    .fill(0xffb347)
    .poly(
      cut(
        [
          { x: from + 14, y: GROUND - 6 },
          { x: from + 90, y: GROUND + 96 },
          { x: to - 90, y: GROUND + 96 },
          { x: to - 14, y: GROUND - 6 },
        ],
        34,
        index + 1,
        50,
      ),
    )
    .fill(DARK)
  container.addChild(hole)
  return {
    container,
    draw({ camera }) {
      container.x = -camera
    },
  }
}

/** The beat from which on the crashes come. */
const CRASHES = 73 * 4

/** What a cue looks like, or null if it is something of its own. */
export const createObstacle = (index: number): Obstacle | null => {
  const cue = CUES[index]
  // The last blow is for the king himself.
  if (index === CUES.length - 1) return null
  if (index === CUES.length - 2) return createChasm(cue, index)
  if (cue.action === "jump") return createMouth(cue, index)
  if (cue.action === "slide") return createBrow(cue, index)
  return cue.at >= CRASHES
    ? createBoulder(cue, index)
    : createThrower(cue, index)
}
