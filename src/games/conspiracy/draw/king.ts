import { Container, Graphics } from "pixi.js"
import { CUES } from "../sim/course"
import { mixColors, type paletteAt } from "./palette"
import { glanceAt } from "./glance"
import { WEAK } from "./place"
import { clamp, cut, mix, pulse, ramp, scatter, smooth, taper } from "./shapes"

const LEAP = CUES[CUES.length - 2]
const LAST_BLOW = CUES[CUES.length - 1]

/** The stones that he spits, and where on his face each comes back to. */
export const SPAT = CUES.filter(({ kind }) => kind === "boulder")
const HITS = [
  { x: 4, y: -128 },
  { x: 74, y: 150 },
  { x: 240, y: 60 },
  { x: -142, y: -42 },
  { x: 176, y: -118 },
  { x: -76, y: 150 },
  { x: -246, y: 90 },
  { x: 70, y: -150 },
  { x: -230, y: -110 },
  { x: 250, y: 200 },
  { x: -90, y: 66 },
  { x: -260, y: 230 },
  { x: 130, y: 60 },
]
/** Which of them knock out a tooth, and which closes an eye */
const TEETH_OUT = new Map([
  [1, [2]],
  [5, [-2, -1]],
])
const SHINER = 3

/** For how many beats a stone flies before it is there, and then back again. */
export const FLIGHT = 2.6
const RETURN = 0.24
/** The beat at which a stone that was struck at a beat is in his face */
export const backAt = (struck: number) => struck + RETURN

/** Where he is while they run from him, from which bar on. He won't keep still. */
const PLACES = [
  { bar: 1, x: 880, y: 350, size: 0.72 },
  { bar: 50, x: 812, y: 262, size: 1 },
  { bar: 54, x: 800, y: 240, size: 1.1 },
  // He bends down to them,
  { bar: 58, x: 960, y: 330, size: 1.62 },
  // looks at them with one eye from very near,
  { bar: 62, x: 1130, y: 340, size: 2.5 },
  // dances when his tune is back,
  { bar: 66, x: 800, y: 236, size: 1.08 },
  { bar: 70, x: 900, y: 300, size: 1.4 },
  // and gets ready to spit.
  { bar: 74, x: 830, y: 226, size: 1.1 },
  // He comes nearer with all that they send back.
  { bar: 77, x: 840, y: 238, size: 1.2 },
  { bar: 80, x: 845, y: 246, size: 1.3 },
  { bar: 82.5, x: 850, y: 252, size: 1.4 },
] as const

const placeAt = (beat: number) => {
  const bar = beat / 4 + 1
  const i = Math.max(
    0,
    PLACES.findLastIndex((each) => each.bar <= bar),
  )
  const to = PLACES[i]
  const from = PLACES[i - 1] ?? to
  const next = PLACES[1]
  // He comes nearer all the time at first, and later he leaps from place to place.
  const share =
    i === 0 ? ramp(bar, 1, next.bar) : smooth(ramp(bar, to.bar, to.bar + 0.75))
  const [a, b] = i === 0 ? [to, next] : i === 1 ? [to, to] : [from, to]
  const dances = ramp(bar, 66, 67) * (1 - ramp(bar, 69.5, 70))
  const rage = ramp(bar, 42, 52)
  return {
    x:
      mix(a.x, b.x, share) +
      26 * Math.sin(beat * 0.11) +
      70 * dances * Math.sin((beat * Math.PI) / 2),
    y:
      mix(a.y, b.y, share) +
      rage * 9 * pulse(beat, 3) -
      34 * dances * Math.abs(Math.sin((beat * Math.PI) / 2)),
    size: mix(a.size, b.size, share),
    turn: 0.07 * dances * Math.sin((beat * Math.PI) / 2),
  }
}

type Dodged = Readonly<{ at: number; isHit: boolean }>
/** What he thinks of how it went, each from 0 to 1 */
const moodAfter = (beat: number, last: Dodged | null, count: number) => {
  const since = last ? beat - last.at : -1
  if (!last || since < 0) return { startled: 0, doubts: 0, gloats: 0 }
  if (last.isHit) {
    return {
      startled: 0,
      doubts: 0,
      gloats: ramp(since, 0, 0.2) * (1 - ramp(since, 2.6, 3.4)),
    }
  }
  const fades = ramp(since, 0, 0.12) * (1 - smooth(ramp(since, 0.5, 1.7)))
  // Mostly he can't believe it, and every third time he frowns with one brow.
  return count % 3 === 0
    ? { startled: 0, doubts: fades, gloats: 0 }
    : { startled: fades, doubts: 0, gloats: 0 }
}

/** How far he goes down behind the hills, and in how many beats he is back */
const DIVE = { deep: 780, sinks: 1.7, rises: 3.2 }
/** He is gone for a moment, and then comes up out of the pit, right under them. */
const diveAt = (beat: number) =>
  beat < LEAP.at
    ? DIVE.deep * ramp(beat, LEAP.at - DIVE.sinks, LEAP.at - 0.1) ** 2
    : DIVE.deep * (1 - ramp(beat, LEAP.at, LEAP.at + DIVE.rises)) ** 3

type Spot = Readonly<{ x: number; y: number }>
const onFace = (beat: number, { x, y }: Spot): Spot => {
  const place = placeAt(beat)
  return { x: place.x + x * place.size, y: place.y + y * place.size }
}
/** Where his mouth is, and where the stone comes back to him. */
export const mouthAt = (beat: number) => onFace(beat, { x: 0, y: 190 })
export const hitAt = (beat: number, stone: number) => onFace(beat, HITS[stone])

const WHITE = 0xffffff
/** What shines in through him. It isn't the colour of what is to be struck. */
const DAY = 0xfff6dc
const SHADE = 0xcfcfda
const DARK = 0x0c0710

/** How he goes to pieces: large ones and small ones, with what was on them */
const PIECES: readonly Readonly<{
  corners: readonly (readonly [number, number])[]
  isShaded?: boolean
}>[] = [
  // Above his left eye, above the right one, and in between
  {
    corners: [
      [-215, -330],
      [-20, -330],
      [-60, -190],
      [-170, -205],
      [-290, -170],
    ],
  },
  {
    corners: [
      [-20, -330],
      [230, -330],
      [285, -170],
      [150, -215],
      [40, -210],
    ],
  },
  {
    corners: [
      [-20, -330],
      [40, -210],
      [-10, -130],
      [-60, -190],
    ],
    isShaded: true,
  },
  // His eyes
  {
    corners: [
      [-290, -170],
      [-170, -205],
      [-60, -190],
      [-10, -130],
      [-60, 20],
      [-200, 90],
      [-330, -20],
    ],
  },
  {
    corners: [
      [40, -210],
      [150, -215],
      [285, -170],
      [330, -20],
      [215, 95],
      [70, 10],
      [-10, -130],
    ],
  },
  // His nose, his cheeks and his mouth
  {
    corners: [
      [-10, -130],
      [70, 10],
      [95, 118],
      [0, 128],
      [-100, 118],
      [-60, 20],
    ],
  },
  {
    corners: [
      [-330, -20],
      [-200, 90],
      [-60, 20],
      [-100, 118],
      [-215, 150],
      [-205, 255],
      [-380, 280],
      [-355, 130],
    ],
    isShaded: true,
  },
  {
    corners: [
      [70, 10],
      [215, 95],
      [330, -20],
      [360, 130],
      [385, 280],
      [205, 250],
      [215, 145],
      [95, 118],
    ],
  },
  {
    corners: [
      [-215, 150],
      [-100, 118],
      [0, 128],
      [95, 118],
      [215, 145],
      [205, 250],
      [120, 300],
      [0, 300],
      [-120, 300],
      [-205, 255],
    ],
  },
  // And his chin
  {
    corners: [
      [-380, 280],
      [-205, 255],
      [-120, 300],
      [0, 300],
      [20, 430],
      [-400, 430],
    ],
  },
  {
    corners: [
      [0, 300],
      [120, 300],
      [205, 250],
      [385, 280],
      [410, 430],
      [20, 430],
    ],
    isShaded: true,
  },
]
const [LEFT_EYE, RIGHT_EYE, NOSE, MOUTH] = [3, 4, 5, 8]
/** Where the spoon goes into him */
const STRUCK = { x: -60, y: 110 }
const NOSE_AT = { x: 0, y: 40 }
const MOUTH_AT = { x: 0, y: 158 }

/**
 * The mountain itself: a face as large as the hall, that nobody would take for one
 * at first. It wakes up bar by bar.
 */
export const createKing = () => {
  const container = new Container()
  const rock = new Graphics()
    .poly(
      cut(
        [
          { x: -400, y: 420 },
          { x: -350, y: 60 },
          { x: -290, y: -130 },
          { x: -250, y: -290 },
          { x: -180, y: -215 },
          { x: -130, y: -345 },
          { x: -50, y: -250 },
          { x: 10, y: -390 },
          { x: 70, y: -250 },
          { x: 150, y: -340 },
          { x: 190, y: -210 },
          { x: 265, y: -280 },
          { x: 300, y: -120 },
          { x: 350, y: 60 },
          { x: 410, y: 420 },
        ],
        20,
        77,
        38,
      ),
    )
    .fill(WHITE)
  for (let i = 0; i < 15; i += 1) {
    const x = -300 + i * 42
    const y = 120 + 90 * Math.sin(i * 2.1)
    rock.poly([x, y, x + 9, y + 130, x + 16, y + 2])
  }
  rock.fill(SHADE)

  const jaw = new Container()
  const gap = new Graphics()
    .poly(
      cut(
        [
          { x: -190, y: -12 },
          { x: 0, y: -26 },
          { x: 190, y: -10 },
          { x: 150, y: 88 },
          { x: 0, y: 118 },
          { x: -150, y: 90 },
          { x: -190, y: -12 },
        ],
        10,
        5,
      ),
    )
    .fill(WHITE)
  const teeth = new Container()
  const upper = Array.from({ length: 9 }, (_, k) => {
    const i = k - 4
    const high = 34 + 9 * Math.cos(i * 1.9)
    const tooth = new Graphics()
      .poly([-17, -18, 17, -18, 3, high - 14])
      .fill(WHITE)
    tooth.x = i * 38
    teeth.addChild(tooth)
    return tooth
  })
  const lowTeeth = new Graphics()
  for (let i = -3; i <= 3; i += 1) {
    lowTeeth.poly([i * 40 - 15, 104, i * 40 + 15, 104, i * 40 - 4, 66])
  }
  lowTeeth.fill(WHITE)
  jaw.addChild(gap, lowTeeth, teeth)

  const nose = new Graphics()
    .poly(
      cut(
        [
          { x: -30, y: -90 },
          { x: -66, y: 62 },
          { x: -20, y: 98 },
          { x: 42, y: 92 },
          { x: 72, y: 50 },
          { x: 26, y: -90 },
        ],
        9,
        12,
      ),
    )
    .fill(SHADE)

  const eyes = [-1, 1].map((side) => {
    const eye = new Container()
    const ball = new Graphics()
      .poly(
        cut(
          [
            { x: -72, y: 0 },
            { x: -36, y: -36 },
            { x: 22, y: -40 },
            { x: 74, y: -4 },
            { x: 30, y: 32 },
            { x: -34, y: 33 },
            { x: -72, y: 0 },
          ],
          7,
          side + 9,
        ),
      )
      .fill(WHITE)
    const pupil = new Graphics().ellipse(0, 0, 13, 26).fill(DARK)
    eye.addChild(ball, pupil)
    eye.position.set(side * 142, -42)
    return { eye, ball, pupil }
  })
  const brows = [-1, 1].map((side) => {
    const brow = new Graphics()
      .poly(
        cut(
          [
            { x: -112, y: -26 },
            { x: 0, y: -46 },
            { x: 112, y: -22 },
            { x: 96, y: 18 },
            { x: -96, y: 16 },
          ],
          12,
          side + 30,
        ),
      )
      .fill(SHADE)
    brow.position.set(side * 142, -90)
    return brow
  })
  /** The light on the edges of his face */
  const light = new Graphics()
  for (const edge of [
    [-250, -280, -282, -130, -338, 50],
    [-129, -334, -176, -212],
    [11, -378, -46, -248],
    [-34, -46, -64, 62],
    [-218, 42, -168, 56, -118, 60],
    [218, 42, 168, 56, 118, 60],
    [-300, 112, -268, 134, -236, 146],
  ]) {
    light.poly(taper(edge, 9))
  }
  light.fill(WHITE)
  const wounds = new Graphics()
  const cracks = [
    [4, 62, 58, 32, 70, -20, 122, -48, 136, -116, 186, -150],
    [70, -20, 104, -8, 140, 22],
    [14, 60, -44, 8, -52, -56, -98, -86, -104, -160],
    [-52, -56, -96, -46, -150, -8, -196, -14],
    [6, 66, 22, -60, 2, -120, 26, -190, 8, -260],
  ]
  for (const crack of cracks) wounds.poly(taper(crack, 30))
  wounds.fill(DARK)
  // The day shines in through them.
  for (const crack of cracks) wounds.poly(taper(crack, 17))
  wounds.fill(WEAK)
  /** Where his own stones hit him: the day shines in there too. */
  const scars = HITS.map(({ x, y }, k) => {
    const scar = new Graphics()
    const isLarge = k < 6
    // Three or five, never four alike: that would look like a sign of some kind.
    const ways = isLarge ? 5 : 3
    const size = isLarge ? 128 : 92
    const arms = Array.from({ length: ways }, (_, i) => {
      const angle = ((i + 0.75 * scatter(k, i)) / ways) * 2 * Math.PI + k
      const long =
        size * (i % 2 === 0 ? 1 : 0.5) * (0.7 + 0.5 * scatter(k, i + 9))
      const at = (along: number, aside: number) => [
        Math.cos(angle) * along - Math.sin(angle) * aside,
        Math.sin(angle) * along + Math.cos(angle) * aside,
      ]
      // It wanders to both sides, each time another bit.
      const aside = [1, 2, 3].map(
        (joint) => 0.22 * long * (scatter(k * 5 + i, joint + 50) - 0.5),
      )
      const main = [
        ...at(0, 0),
        ...at(0.3 * long, aside[0]),
        ...at(0.62 * long, aside[1]),
        ...at(long, aside[2]),
      ]
      const turns = scatter(k, i + 70) < 0.5 ? 1 : -1
      const fork = [
        ...at(0.3 * long, aside[0]),
        ...at(0.55 * long, aside[0] + 0.2 * long * turns),
        ...at(0.72 * long, aside[0] + 0.24 * long * turns),
      ]
      return { main, fork, isLong: i % 2 === 0 }
    })
    for (const { main, fork, isLong } of arms) {
      scar.poly(taper(main, 17))
      if (isLong) scar.poly(taper(fork, 9))
    }
    scar.fill(DARK)
    // The day shines through where it is widest.
    for (const { main } of arms) scar.poly(taper(main.slice(0, 6), 6))
    scar.fill(DAY)
    scar.position.set(x, y)
    return scar
  })
  /** What all of the blows lead to: a gap that opens from the top of his head */
  const fissure = new Graphics()
  const FISSURE = [
    [-14, -322],
    [32, -270],
    [-18, -204],
    [28, -146],
    [-8, -86],
    [20, -20],
    [-14, 60],
    [22, 140],
    [-16, 220],
    [34, 290],
    [-8, 360],
    [24, 440],
  ]
  let split = 0
  const drawFissure = (share: number) => {
    if (share === split) return
    split = share
    fissure.clear()
    const many = Math.ceil(share * FISSURE.length)
    if (many < 2) return
    const line = FISSURE.slice(0, many).flat()
    fissure
      .poly(taper(line, 14 + 16 * share))
      .fill(DARK)
      .poly(taper(line, 4 + 14 * share))
      .fill(DAY)
  }
  /** What is left of him: the same face, in pieces that fit together */
  const pieces = PIECES.map(({ corners, isShaded }, i) => {
    const x = corners.reduce((sum, each) => sum + each[0], 0) / corners.length
    const y = corners.reduce((sum, each) => sum + each[1], 0) / corners.length
    const graphics = new Graphics()
      .poly(corners.flatMap(([right, down]) => [right - x, down - y]))
      .fill(isShaded ? SHADE : WHITE)
      .stroke({ width: 7, color: 0x74748c, join: "round" })
    // They fly apart from where the spoon struck.
    const [right, down] = [x - STRUCK.x, y - STRUCK.y]
    const far = Math.hypot(right, down)
    // None of it goes into the ground at once.
    const away = { x: right / far, y: Math.min(-0.1, down / far) }
    return { graphics, x, y, away, salt: scatter(i, 71) }
  })
  /** Puts something where it was on a piece, wherever that is by now. */
  const carry = (part: Container, piece: number, x: number, y: number) => {
    const { graphics, x: midX, y: midY } = pieces[piece]
    const { rotation } = graphics
    const [right, down] = [x - midX, y - midY]
    part.position.set(
      graphics.x + right * Math.cos(rotation) - down * Math.sin(rotation),
      graphics.y + right * Math.sin(rotation) + down * Math.cos(rotation),
    )
    part.rotation = rotation
  }
  const rays = new Graphics()
  for (let i = 0; i < 14; i += 1) {
    const angle = ((i + 0.5 * scatter(i, 61)) / 14) * 2 * Math.PI
    const wide = 0.09 + 0.1 * scatter(i, 62)
    rays.poly([
      0,
      0,
      900 * Math.cos(angle - wide),
      900 * Math.sin(angle - wide),
      900 * Math.cos(angle + wide),
      900 * Math.sin(angle + wide),
    ])
  }
  rays.fill({ color: DAY, alpha: 0.75 }).circle(0, 0, 210).fill(DAY)
  rays.position.set(-10, 60)
  const ruins = new Container()
  ruins.addChild(...pieces.map(({ graphics }) => graphics))
  ruins.visible = false
  /** Where he can be broken: on his nose */
  const weak = new Graphics()
  const small = [
    [-52, 74, -20, 52, -8, 14, 18, -8, 16, -44],
    [-20, 52, 10, 66, 38, 50],
    [-8, 14, -30, 0, -34, -22],
  ]
  for (const crack of small) weak.poly(taper(crack, 22))
  weak.fill(DARK)
  for (const crack of small) weak.poly(taper(crack, 13))
  weak.fill(WEAK)
  weak.pivot.set(0, 30)
  weak.position.set(0, 30)
  const lump = new Graphics()
    .ellipse(0, 0, 84, 58)
    .fill(WHITE)
    .poly([-74, 4, 70, -2, 66, 9, -70, 14])
    .fill(DARK)
  lump.position.set(-142, -42)
  container.addChild(
    rays,
    ruins,
    rock,
    light,
    // Behind his mouth, as they can't go on in the air
    fissure,
    ...scars,
    jaw,
    ...eyes.map(({ eye }) => eye),
    nose,
    lump,
    ...brows,
    weak,
    wounds,
  )

  return {
    container,
    draw(
      beat: number,
      palette: ReturnType<typeof paletteAt>,
      runnerX: number,
      /** The beat at which he was struck, or null. */
      struck: number | null,
      /** The beat at which each of his stones came back to him, or null */
      blows: readonly (number | null)[],
      /** How the last thing he sent went, and how many there were */
      last: Dodged | null,
      count: number,
    ) {
      const bar = beat / 4 + 1
      // One eye first: a crack of light that wasn't there a moment ago
      const awake = [
        mix(ramp(bar, 8, 10) * 0.42, 1, smooth(ramp(bar, 36, 50))),
        mix(ramp(bar, 21, 23) * 0.42, 1, smooth(ramp(bar, 36, 50))),
      ]
      const rage = ramp(bar, 42, 52)
      const beating = pulse(beat, 3)
      const mood = moodAfter(beat, last, count)
      // While only his eyes can be seen, they give him away already.
      const startled = Math.max(rage, ramp(bar, 23, 24)) * mood.startled
      const doubts = rage * mood.doubts
      const gloats = rage * mood.gloats
      const place = placeAt(beat)
      // How hard he is still shaken by what came back
      const jolt = blows.reduce<number>(
        (sum, at) =>
          at === null || beat < at
            ? sum
            : Math.max(sum, Math.exp(-2.6 * (beat - at))),
        0,
      )
      container.position.set(place.x + 46 * jolt, place.y - 20 * jolt)
      container.scale.set(place.size)
      container.rotation = place.turn + 0.09 * jolt

      // In the end he comes himself, nose first.
      const comes = smooth(ramp(beat, LEAP.at, LEAP.until))
      const blow = struck ?? LAST_BLOW.at + 1
      const falls = Math.max(0, beat - blow)
      if (comes > 0) {
        const large = mix(place.size, 1.5, comes)
        container.scale.set(large)
        container.position.set(
          mix(container.x, runnerX + 212, comes) + 40 * falls,
          mix(container.y, 292, comes),
        )
        container.rotation *= 1 - comes
      }
      container.y += diveAt(beat)
      // The day bursts through him, and he goes to pieces.
      const bursts = Math.max(0, falls - 0.35)
      const isBroken = bursts > 0
      ruins.visible = isBroken
      // Once only, and then it is simply day.
      rays.visible = falls > 0 && falls < 3
      rays.scale.set(0.3 + 1.1 * ramp(falls, 0.2, 1.4))
      rays.rotation = 0.12 * falls
      rays.alpha = 0.9 * (1 - ramp(falls, 0.9, 3))
      container.visible = bursts < 9
      for (const part of [rock, light, wounds]) {
        part.visible = !isBroken
      }
      scars.forEach((scar, i) => {
        const at = blows[i] ?? null
        const grown = at === null ? 0 : ramp(beat, at, at + 0.2)
        scar.visible = grown > 0 && !isBroken
        scar.scale.set(grown * (1 + 0.12 * beating))
        // In the end only his nose matters.
        scar.alpha = 1 - 0.75 * comes
      })
      const returned = blows.filter((at) => at !== null && beat >= at).length
      drawFissure(clamp((returned - 2) / (SPAT.length - 2)))
      fissure.visible = !isBroken
      fissure.alpha = 1 - 0.75 * comes
      const isOutAt = (i: number) => {
        const at = blows[i] ?? null
        return at !== null && beat >= at
      }
      upper.forEach((tooth) => {
        tooth.visible = true
      })
      for (const [i, out] of TEETH_OUT) {
        if (!isOutAt(i)) continue
        for (const each of out) upper[each + 4].visible = false
      }
      lump.visible = isOutAt(SHINER) && !isBroken
      // While he is only behind it all, he is as pale as what is far away.
      const haze = rage * (1 - comes)
      const color = mixColors(
        mixColors(palette.far, palette.middle, 0.35),
        palette.low,
        0.34 * haze,
      )
      rock.tint = color
      light.tint = mixColors(color, palette.low, 0.3)
      lump.tint = mixColors(color, 0x7a3aa0, 0.5)
      wounds.visible = struck !== null && falls > 0 && !isBroken
      if (isBroken) {
        // At first all at once, and then they only fall.
        const flown = 74 * (1 - Math.exp(-3 * bursts)) + 78 * bursts
        for (const { graphics, x, y, away, salt } of pieces) {
          graphics.position.set(
            x + away.x * flown * (0.9 + 0.5 * salt) + 50 * bursts,
            y + away.y * flown - 74 * bursts + 44 * bursts ** 2,
          )
          graphics.rotation = (salt - 0.5) * 1.1 * bursts
          graphics.tint = mixColors(color, palette.low, 0.3 * salt)
        }
      }
      weak.visible = comes > 0 && struck === null && !isBroken
      weak.scale.set(1.25 + 0.3 * pulse(beat, 2))
      // It swells, and gets red.
      nose.tint = mixColors(
        mixColors(color, palette.low, 0.12),
        0xf0506a,
        0.8 * comes,
      )
      nose.scale.set(1 + 0.12 * comes)
      for (const brow of brows) brow.tint = mixColors(color, palette.high, 0.25)
      const isBlinking = Math.floor(beat) % 14 === 0 && rage < 1
      eyes.forEach(({ eye, ball, pupil }, i) => {
        // His eyes are the last to know.
        const side = i === 0 ? -1 : 1
        if (isBroken)
          carry(eye, i === 0 ? LEFT_EYE : RIGHT_EYE, side * 142, -42)
        else eye.position.set(side * 142, -42)
        const isShut = i === 0 && isOutAt(SHINER)
        const open = isBroken
          ? 1.35
          : isShut
            ? 0.3
            : awake[i] *
              (isBlinking ? clamp(beat % 1) : 1) *
              (1 - glanceAt(beat)) *
              (1 +
                mix(0.95, 0.42, rage) * startled -
                0.5 * gloats -
                (i === 0 ? 0.5 : 0) * doubts)
        eye.scale.y = Math.max(0.02, open)
        eye.visible = awake[i] > 0.01 && (!isShut || isBroken)
        ball.tint = mixColors(palette.glow, color, 0.22 * haze)
        const to = clamp((runnerX - container.x - eye.x) / 14, -40, 40)
        pupil.x = to + 6 * Math.sin(beat * 0.7) * (1 - rage)
        pupil.y = 8
        pupil.scale.set(1 - 0.45 * startled)
      })
      brows.forEach((brow, i) => {
        const side = i === 0 ? 1 : -1
        brow.rotation =
          side * (mix(-0.05, 0.3, rage) - 0.42 * startled - 0.3 * gloats)
        brow.y =
          -90 +
          34 * (1 - awake[i]) +
          14 * rage -
          5 * beating * rage -
          40 * jolt -
          mix(12, 34, rage) * startled -
          (i === 1 ? 44 : -8) * doubts
        brow.x = -side * 142
        if (!isBroken) return
        carry(brow, i === 0 ? LEFT_EYE : RIGHT_EYE, -side * 142, -112)
        brow.rotation -= side * 0.35
      })
      // From the chase on, it sings along with all of its teeth.
      jaw.visible = bar > 41
      // When one of his things hits them, he laughs.
      const sings = mix(
        mix(0.5, 0.35 + 0.65 * beating, rage),
        0.9 + 0.5 * Math.sin(beat * 4 * Math.PI),
        gloats,
      )
      // He opens it wide for each stone.
      const spits = SPAT.reduce(
        (sum, { at }) =>
          Math.max(
            sum,
            ramp(beat, at - FLIGHT - 0.5, at - FLIGHT) *
              (1 - ramp(beat, at - FLIGHT + 0.2, at - FLIGHT + 0.8)),
          ),
        0,
      )
      const mouth = ramp(bar, 41, 50) * mix(mix(sings, 1.5, spits), 1.25, comes)
      jaw.scale.y = isBroken ? 0.8 : Math.max(0.02, mouth)
      if (isBroken) {
        carry(jaw, MOUTH, MOUTH_AT.x, MOUTH_AT.y)
        carry(nose, NOSE, NOSE_AT.x, NOSE_AT.y)
      } else {
        jaw.position.copyFrom(MOUTH_AT)
        nose.position.copyFrom(NOSE_AT)
        for (const part of [jaw, nose, ...eyes.map(({ eye }) => eye)]) {
          part.rotation = 0
        }
      }
      gap.tint = mixColors(DARK, color, 0.55 * haze)
      const enamel = mixColors(palette.rim, color, 0.5 * haze)
      for (const tooth of upper) tooth.tint = enamel
      lowTeeth.tint = enamel
    },
  }
}
