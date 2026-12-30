import { Container, FillGradient, Graphics, GraphicsContext } from "pixi.js"
import { mixColors } from "./palette"
import { GROUND, MARGIN, RIGHT } from "./place"
import { cut, scatter } from "./shapes"

const WHITE = 0xffffff
/** On a white shape, it is the same colour as the shape, but darker. */
const SHADE = 0xc4c4d2
const DEEP = 0x8f8fa4
/** Where the ridge in front of them hides their feet. */
const FOOT = GROUND - 20

type Landmark = Readonly<{
  shape: Graphics
  /** What it is made of */
  hue: number
  /** What shines in it, if anything: its windows. */
  windows?: Graphics
  /** What turns, and where about. */
  wheel?: Graphics
}>

const chain = (shape: Graphics, x: number, from: number, to: number) => {
  for (let y = from; y < to; y += 19) {
    shape.ellipse(x, y, 5, 10).stroke({ width: 4.5, color: WHITE })
  }
}

/** Kitchen things, as large as trees. One hook has nothing on it. */
const rack = (isRobbed: boolean): Landmark => {
  const shape = new Graphics()
  chain(shape, -190, -MARGIN, 100)
  chain(shape, 190, -MARGIN, 100)
  shape.roundRect(-240, 96, 480, 22, 9).fill(WHITE)
  const hooks = [-190, -95, 0, 95, 190]
  hooks.forEach((x, i) => {
    shape
      .moveTo(x, 116)
      .lineTo(x, 136)
      .arc(x - 8, 136, 8, 0, Math.PI)
      .stroke({ width: 6, color: WHITE })
    if (i === 2 && isRobbed) return
    if (i % 5 === 0) {
      // A sieve
      shape
        .rect(x - 6, 140, 12, 120)
        .circle(x, 300, 48)
        .fill(WHITE)
        .circle(x, 300, 36)
        .fill(DEEP)
      for (let line = -2; line <= 2; line += 1) {
        shape
          .moveTo(x + line * 14, 268)
          .lineTo(x + line * 14, 332)
          .moveTo(x - 33, 300 + line * 13)
          .lineTo(x + 33, 300 + line * 13)
      }
      shape.stroke({ width: 3, color: WHITE })
    } else if (i % 5 === 1) {
      // A whisk
      shape.rect(x - 7, 140, 14, 110).fill(WHITE)
      for (const wide of [10, 26, 40]) {
        shape.ellipse(x, 312, wide, 66).stroke({ width: 5, color: WHITE })
      }
    } else if (i % 5 === 3) {
      // A pan
      shape
        .rect(x - 8, 140, 16, 100)
        .circle(x, 296, 62)
        .fill(WHITE)
        .circle(x, 296, 48)
        .fill(SHADE)
    } else {
      // A ladle
      shape
        .rect(x - 6, 140, 12, 170)
        .moveTo(x - 46, 306)
        .lineTo(x + 22, 306)
        .bezierCurveTo(x + 20, 366, x - 48, 366, x - 46, 306)
        .fill(WHITE)
    }
  })
  return { shape, hue: 0xe08a4a }
}

const cauldron = (): Landmark => {
  const shape = new Graphics()
  chain(shape, -96, -MARGIN, 236)
  chain(shape, 96, -MARGIN, 236)
  shape
    .moveTo(-132, 250)
    .bezierCurveTo(-190, 450, 190, 450, 132, 250)
    .closePath()
    .fill(WHITE)
    .roundRect(-150, 226, 300, 34, 14)
    .fill(WHITE)
    .moveTo(-104, 282)
    .bezierCurveTo(-120, 350, -80, 384, -40, 394)
    .stroke({ width: 9, color: SHADE, cap: "round" })
  // Something looks out of it.
  shape.ellipse(-34, 222, 44, 26).ellipse(42, 226, 30, 18).fill(SHADE)
  const windows = new Graphics()
    .circle(-46, 212, 6)
    .circle(-26, 212, 6)
    .fill(WHITE)
  return { shape, windows, hue: 0x9a7cc0 }
}

const dishes = (salt: number): Landmark => {
  const shape = new Graphics()
  let y = FOOT
  for (let i = 0; i < 6; i += 1) {
    const x = 26 * (scatter(salt, i) - 0.5)
    const wide = 118 - 7 * i
    shape
      .poly([
        x - wide,
        y - 30,
        x + wide,
        y - 30,
        x + wide * 0.5,
        y,
        x - wide * 0.5,
        y,
      ])
      .fill(i % 2 === 0 ? WHITE : SHADE)
    y -= 31
  }
  // Two cups on top of the plates
  for (const [x, up] of [
    [-22, 0],
    [2, 84],
  ]) {
    shape
      .poly([
        x - 52,
        y - 84 - up,
        x + 52,
        y - 84 - up,
        x + 34,
        y - up,
        x - 34,
        y - up,
      ])
      .fill(up === 0 ? WHITE : SHADE)
      .ellipse(x + 58, y - 46 - up, 20, 24)
      .stroke({ width: 11, color: up === 0 ? WHITE : SHADE })
  }
  return { shape, hue: 0x8fc4cc }
}

/** What was for dinner. */
const fish = (): Landmark => {
  const shape = new Graphics()
    .moveTo(-190, FOOT - 60)
    .quadraticCurveTo(0, FOOT - 170, 170, FOOT - 130)
    .stroke({ width: 15, color: WHITE, cap: "round" })
  for (let i = 0; i < 8; i += 1) {
    const share = (i + 0.5) / 8
    const x = -170 + 330 * share
    const y = FOOT - 72 - 92 * Math.sin(share * 1.9)
    const long = 105 * Math.sin(Math.PI * (0.2 + 0.7 * share))
    shape
      .moveTo(x, y)
      .quadraticCurveTo(x - 6, y - long * 0.6, x - 34, y - long)
      .moveTo(x, y)
      .quadraticCurveTo(x + 6, y + long * 0.4, x - 16, y + long * 0.9)
  }
  shape
    .stroke({ width: 9, color: WHITE, cap: "round" })
    .poly([-190, FOOT - 60, -262, FOOT - 130, -236, FOOT - 56, -262, FOOT + 4])
    .fill(WHITE)
    .poly([
      160,
      FOOT - 190,
      262,
      FOOT - 150,
      282,
      FOOT - 112,
      230,
      FOOT - 104,
      268,
      FOOT - 82,
      162,
      FOOT - 74,
    ])
    .fill(WHITE)
    .circle(212, FOOT - 146, 14)
    .fill(DEEP)
  return { shape, hue: 0xe8d09a }
}

/** They live in there, one above the other. */
const houses = (salt: number): Landmark => {
  const shape = new Graphics()
    .poly(
      cut(
        [
          { x: -120, y: FOOT + 40 },
          { x: -92, y: 330 },
          { x: -70, y: 190 },
          { x: -8, y: 84 },
          { x: 52, y: 180 },
          { x: 88, y: 320 },
          { x: 126, y: FOOT + 40 },
        ],
        16,
        salt,
      ),
    )
    .fill(WHITE)
  const windows = new Graphics()
  for (let i = 0; i < 9; i += 1) {
    const row = Math.floor(i / 2)
    const x = (i % 2 === 0 ? -34 : 30) + 16 * (scatter(salt, i) - 0.5)
    const y = 210 + row * 62 + 18 * scatter(salt, i + 20)
    shape
      .roundRect(x - 17, y - 22, 34, 42, 15)
      .fill(DEEP)
      .poly([x - 26, y - 16, x, y - 40, x + 26, y - 16])
      .fill(SHADE)
    if (scatter(salt, i + 40) > 0.25)
      windows.roundRect(x - 11, y - 15, 22, 30, 9)
  }
  windows.fill(WHITE)
  // A balcony, and steps
  shape
    .rect(-128, 348, 250, 11)
    .rect(-122, 322, 6, 30)
    .rect(-98, 322, 6, 30)
    .rect(110, 322, 6, 30)
    .rect(-128, 318, 40, 7)
    .fill(SHADE)
  return { shape, windows, hue: 0xc8705a }
}

/** It turns, and nobody knows what for. */
const mill = (): Landmark => {
  const shape = new Graphics()
    .poly([-26, FOOT + 40, -12, 250, 12, 250, 26, FOOT + 40])
    .fill(WHITE)
  const wheel = new Graphics()
    .circle(0, 0, 128)
    .stroke({ width: 20, color: WHITE })
    .circle(0, 0, 24)
    .fill(WHITE)
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * 2 * Math.PI
    const [x, y] = [Math.cos(angle), Math.sin(angle)]
    if (i % 2 === 0) wheel.moveTo(0, 0).lineTo(x * 124, y * 124)
    wheel.moveTo(x * 130, y * 130).lineTo(x * 162, y * 162)
  }
  wheel.stroke({ width: 13, color: SHADE })
  wheel.position.set(0, 256)
  return { shape, wheel, hue: 0xc89a4a }
}

/** The one who wanted a spoon before. They still have the fork. */
const cage = (): Landmark => {
  const shape = new Graphics()
  chain(shape, 0, -MARGIN, 128)
  shape
    .moveTo(-86, 210)
    .bezierCurveTo(-80, 120, 80, 120, 86, 210)
    .stroke({ width: 13, color: WHITE })
    .roundRect(-98, 392, 196, 20, 8)
    .fill(WHITE)
  for (const x of [-86, -52, 52, 86]) {
    shape.moveTo(x, 200).lineTo(x, 396)
  }
  shape
    .stroke({ width: 8, color: WHITE })
    .circle(4, 292, 27)
    .roundRect(-12, 310, 30, 16, 5)
    .fill(SHADE)
    .circle(-6, 292, 7)
    .circle(14, 292, 7)
    .fill(DEEP)
    .poly([-26, 280, 4, 226, 36, 280])
    .fill(WHITE)
    .moveTo(2, 326)
    .lineTo(0, 386)
    .moveTo(-24, 344)
    .lineTo(26, 344)
    .moveTo(-20, 360)
    .lineTo(22, 360)
    .moveTo(26, 344)
    .lineTo(38, 300)
    .stroke({ width: 7, color: SHADE, cap: "round" })
  for (const x of [30, 38, 46]) shape.moveTo(x, 262).lineTo(x, 292)
  shape
    .moveTo(30, 292)
    .lineTo(46, 292)
    .moveTo(38, 292)
    .lineTo(38, 392)
    .stroke({ width: 5, color: WHITE, cap: "round" })
  return { shape, hue: 0xb0a878 }
}

const bridge = (): Landmark => {
  const shape = new Graphics()
  const windows = new Graphics()
  const wide = 300
  const sag = (x: number) => 250 + 96 * (1 - (x / wide) ** 2)
  shape
    .poly([
      -wide - 60,
      FOOT + 40,
      -wide - 50,
      230,
      -wide + 6,
      226,
      -wide + 22,
      FOOT + 40,
    ])
    .poly([
      wide + 60,
      FOOT + 40,
      wide + 50,
      230,
      wide - 6,
      226,
      wide - 22,
      FOOT + 40,
    ])
    .fill(WHITE)
  for (let i = -11; i <= 11; i += 1) {
    const x = i * 26
    const y = sag(x)
    shape.poly([x - 11, y, x + 11, y, x + 10, y + 9, x - 10, y + 9]).fill(WHITE)
    if (i % 3 === 0) {
      shape.rect(x - 2, y - 52, 4, 54).fill(WHITE)
      if (i % 2 !== 0) {
        shape.roundRect(x - 9, y + 16, 18, 24, 6).fill(SHADE)
        windows.roundRect(x - 6, y + 19, 12, 18, 5)
      }
    }
  }
  windows.fill(WHITE)
  for (const up of [-52, 4]) {
    for (let i = -10; i <= 10; i += 1) {
      const x = i * 30
      if (i === -10) shape.moveTo(x, sag(x) + up)
      else shape.lineTo(x, sag(x) + up)
    }
    shape.stroke({ width: 5, color: WHITE })
  }
  return { shape, windows, hue: 0xb87a50 }
}

/** How they draw */
const SCRATCH = {
  width: 9,
  color: DEEP,
  cap: "round",
  join: "round",
} as const

/** Who it is about: a hat, two legs, and what they took */
const scratchThief = (shape: Graphics, x: number, y: number) => {
  shape
    .circle(x, y, 17)
    .moveTo(x, y + 18)
    .lineTo(x - 6, y + 62)
    .lineTo(x - 32, y + 90)
    .moveTo(x - 6, y + 62)
    .lineTo(x + 22, y + 86)
    .moveTo(x - 2, y + 32)
    .lineTo(x - 36, y + 14)
    .lineTo(x - 50, y - 12)
    .stroke(SCRATCH)
    .poly([x - 22, y - 8, x - 28, y - 58, x + 22, y - 10])
    .fill(DEEP)
    .ellipse(x - 56, y - 30, 13, 18)
    .fill(DEEP)
}

/** Where they are to go */
const scratchMouth = (shape: Graphics, x: number, y: number) =>
  shape
    .moveTo(x, y)
    .bezierCurveTo(x + 40, y - 50, x + 130, y - 44, x + 146, y + 18)
    .bezierCurveTo(x + 154, y + 100, x + 70, y + 130, x + 2, y + 104)
    .lineTo(x + 60, y + 52)
    .closePath()
    .poly([x + 22, y + 22, x + 32, y + 44, x + 44, y + 36])
    .poly([x + 24, y + 86, x + 36, y + 64, x + 48, y + 72])
    .stroke(SCRATCH)
    .circle(x + 80, y - 4, 9)
    .fill(DEEP)

const scratchWay = (
  shape: Graphics,
  dashes: readonly (readonly number[])[],
) => {
  for (const [x, y, right, down] of dashes) {
    shape.moveTo(x, y).lineTo(x + right, y + down)
  }
  shape.stroke(SCRATCH)
}
const STRAIGHT = [-88, -46, -4].map((x) => [x, 370, 20, -4])

/** Each time that they come by it, there is something else on it. */
const CHAPTERS: readonly ((shape: Graphics) => void)[] = [
  // Whoever has the spoon runs straight into a large mouth.
  (shape) => {
    scratchThief(shape, -140, 330)
    scratchWay(shape, STRAIGHT)
    scratchMouth(shape, 60, 300)
  },
  // The same with an arrow, so that everybody gets it, and all the times that it
  // was tried before
  (shape) => {
    scratchThief(shape, -140, 330)
    shape.moveTo(8, 348).lineTo(34, 364).lineTo(12, 386)
    const tries = Array.from({ length: 9 }, (_, i) => [
      -90 + i * 17,
      236,
      -2,
      26,
    ])
    scratchWay(shape, [...STRAIGHT, ...tries])
    scratchMouth(shape, 60, 300)
  },
  // What happened: over it, and away
  (shape) => {
    scratchMouth(shape, -150, 330)
    scratchWay(shape, [
      [-196, 372, 8, -24],
      [-172, 312, 18, -24],
      [-128, 262, 26, -12],
      [-72, 246, 28, 4],
      [-14, 268, 20, 18],
      [28, 308, 14, 22],
    ])
    scratchThief(shape, 150, 322)
  },
  // Then he has to do it himself, who is much larger, and has a crown.
  (shape) => {
    scratchThief(shape, -160, 336)
    shape
      .poly([10, 270, 6, 224, 52, 250, 92, 216, 130, 250, 180, 224, 172, 270])
      .fill(DEEP)
      .poly([2, 276, 184, 276, 200, 420, -14, 420])
      .poly([34, 306, 78, 322, 40, 332])
      .poly([152, 306, 108, 322, 146, 332])
      .poly([16, 394, 32, 362, 58, 390, 84, 362, 110, 390, 138, 362, 170, 394])
      .stroke(SCRATCH)
    scratchWay(shape, [
      [-104, 376, 20, -4],
      [-62, 372, 20, -4],
    ])
  },
  // All of it struck out, and one of them runs
  (shape) => {
    scratchMouth(shape, -170, 296)
    shape
      .moveTo(-196, 276)
      .lineTo(-22, 262)
      .lineTo(-204, 318)
      .lineTo(2, 310)
      .lineTo(-206, 364)
      .lineTo(6, 358)
      .lineTo(-196, 410)
      .lineTo(-12, 412)
      .stroke({ ...SCRATCH, width: 13 })
      .poly([104, 326, 92, 290, 122, 306, 152, 288, 146, 326])
      .fill(DEEP)
      .circle(126, 330, 20)
      .moveTo(126, 350)
      .lineTo(118, 386)
      .lineTo(86, 400)
      .moveTo(118, 386)
      .lineTo(148, 418)
      .moveTo(122, 362)
      .lineTo(92, 338)
      .moveTo(122, 362)
      .lineTo(158, 344)
      .stroke(SCRATCH)
    scratchWay(shape, [
      [38, 340, 26, 0],
      [28, 372, 30, 0],
      [42, 404, 22, 0],
    ])
  },
]

/** What they are up to, scratched into a slab of stone */
const plan =
  (chapter: number) =>
  (salt: number): Landmark => {
    const shape = new Graphics()
      .poly(
        cut(
          [
            { x: -236, y: FOOT + 40 },
            { x: -222, y: 214 },
            { x: -60, y: 190 },
            { x: 120, y: 204 },
            { x: 232, y: 226 },
            { x: 240, y: FOOT + 40 },
          ],
          12,
          salt,
        ),
      )
      .fill(WHITE)
    CHAPTERS[chapter](shape)
    return { shape, hue: 0xa89a86 }
  }

/** In this order */
const ALL: readonly ((salt: number) => Landmark)[] = [
  () => rack(true),
  dishes,
  plan(0),
  cage,
  houses,
  cauldron,
  bridge,
  mill,
  fish,
  plan(1),
  () => rack(true),
  dishes,
  plan(2),
  cage,
  houses,
  cauldron,
  bridge,
  mill,
  fish,
  plan(3),
  () => rack(true),
  dishes,
  plan(4),
  cage,
]
const FIRST = 700
const APART = 600
/** As far as one reaches to either side. */
const REACH = 380

const createEmbers = () =>
  new GraphicsContext().circle(0, 0, 330).fill(
    new FillGradient({
      type: "radial",
      center: { x: 0.5, y: 0.5 },
      innerRadius: 0,
      outerCenter: { x: 0.5, y: 0.5 },
      outerRadius: 0.5,
      colorStops: [
        { offset: 0, color: "rgba(255,140,60,0.8)" },
        { offset: 0.45, color: "rgba(255,110,50,0.34)" },
        { offset: 1, color: "rgba(255,110,60,0)" },
      ],
    }),
  )

/** What there is to be seen on the way through the mountain. */
export const createLandmarks = () => {
  const container = new Container()
  const fires = createEmbers()
  const all = ALL.map((create, i) => {
    const { shape, windows, wheel, hue } = create(i + 3)
    const landmark = new Container()
    // The last of the fires, somewhere behind it
    const embers = new Graphics(fires)
    embers.blendMode = "add"
    embers.position.set(30 * (scatter(i, 72) - 0.5), 330)
    landmark.addChild(embers, shape)
    if (wheel) landmark.addChild(wheel)
    if (windows) landmark.addChild(windows)
    container.addChild(landmark)
    const x = FIRST + i * APART + 120 * (scatter(i, 71) - 0.5)
    return { landmark, embers, shape, windows, wheel, hue, x }
  })
  return {
    container,
    /**
     * `own` is how much one sees of what each is made of, and `lit` how much light
     * there is in the windows, from 0 to 1.
     */
    draw(
      camera: number,
      beat: number,
      color: number,
      own: number,
      light: number,
      lit: number,
    ) {
      for (const { landmark, embers, shape, windows, wheel, hue, x } of all) {
        landmark.x = x - camera
        landmark.visible = landmark.x > -REACH && landmark.x < RIGHT + REACH
        if (!landmark.visible) continue
        const tint = mixColors(color, hue, own)
        shape.tint = tint
        embers.alpha = 0.62 + 0.06 * Math.sin(beat * 1.3 + x)
        if (wheel) {
          wheel.tint = tint
          wheel.rotation = beat * 0.26
        }
        if (windows) {
          windows.tint = light
          windows.alpha = lit
        }
      }
    },
  }
}
