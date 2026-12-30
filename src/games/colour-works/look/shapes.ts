import { FillGradient, type Graphics } from "pixi.js"
import type { PARTS } from "../sim/picture"
import { fade } from "./paint"

/** Where the picture hangs, and how big it is. */
export const PLACE = { x: 892, y: 20 } as const
export const WIDTH = 368
export const HEIGHT = 640

export type PartId = (typeof PARTS)[number]["id"]
type Shape = Readonly<{
  /** Between these its paint rises. */
  top: number
  bottom: number
  /** Its grey, before it is painted. */
  grey: number
  /** How much lighter it is at its top, and at its bottom: below 0 is darker. */
  tones: readonly [number, number]
  outline: (g: Graphics) => Graphics
  /** Light and shade, which is on the grey and on the paint. */
  details: (g: Graphics) => Graphics
}>

const light = (alpha: number) => ({ color: 0xffffff, alpha })
const shade = (alpha: number) => ({ color: 0x000000, alpha })

const lit = (colour: number, by: number) =>
  fade(colour, by > 0 ? 0xffffff : 0x000000, Math.abs(by))

/** What fills a part: its colour, from its light top to its dark bottom. */
export const fillOf = (id: PartId, colour: number) => {
  const { top, bottom, tones } = SHAPES[id]
  return new FillGradient({
    type: "linear",
    start: { x: 0, y: top },
    end: { x: 0, y: bottom },
    textureSpace: "global",
    colorStops: tones.map((tone, offset) => ({
      offset,
      color: lit(colour, tone),
    })),
  })
}

/** Where the crown has its lobes, and how big they are. */
const LEAVES = [
  [118, 356, 46],
  [66, 334, 44],
  [170, 326, 46],
  [54, 274, 46],
  [184, 266, 44],
  [118, 280, 66],
  [88, 214, 46],
  [150, 212, 46],
  [120, 186, 34],
] as const

/** Leaves that catch the light or lie in shade, seeming to be at random. */
const CLUMPS = Array.from({ length: 60 }, (_, i) => {
  const angle = i * 2.4
  const far = Math.sqrt(i / 60)
  return {
    x: 116 + Math.cos(angle) * far * 90,
    y: 272 + Math.sin(angle) * far * 106,
  }
})

export const SHAPES: Readonly<Record<PartId, Shape>> = {
  sky: {
    top: 0,
    bottom: 480,
    grey: 0x949cb1,
    tones: [-0.06, 0.6],
    outline: (g) => g.rect(0, 0, WIDTH, HEIGHT),
    details: (g) => g,
  },
  hill: {
    top: 420,
    bottom: HEIGHT,
    grey: 0x82899b,
    tones: [0.32, -0.16],
    outline: (g) =>
      g
        // One further away, and then the near one.
        .moveTo(225, 440)
        .bezierCurveTo(260, 392, 320, 384, WIDTH, 398)
        .lineTo(WIDTH, 500)
        .lineTo(225, 500)
        .closePath()
        .moveTo(0, 482)
        .bezierCurveTo(110, 412, 240, 422, WIDTH, 452)
        .lineTo(WIDTH, HEIGHT)
        .lineTo(0, HEIGHT)
        .closePath(),
    details: (g) => {
      g.moveTo(230, 438)
        .bezierCurveTo(262, 394, 320, 386, WIDTH, 400)
        .lineTo(WIDTH, 451)
        .quadraticCurveTo(300, 436, 230, 432)
        .closePath()
        .fill(light(0.3))
        .moveTo(0, 580)
        .bezierCurveTo(120, 520, 240, 590, WIDTH, 540)
        .lineTo(WIDTH, HEIGHT)
        .lineTo(0, HEIGHT)
        .closePath()
        .fill(shade(0.07))
        // The path from the door.
        .moveTo(263, 519)
        .bezierCurveTo(252, 560, 292, 585, 236, HEIGHT)
        .lineTo(308, HEIGHT)
        .bezierCurveTo(334, 585, 280, 560, 285, 519)
        .closePath()
        .fill(light(0.45))
        // The shadows of the tree and the house.
        .ellipse(130, 558, 78, 12)
        .ellipse(290, 521, 78, 7)
        .fill(shade(0.16))
      for (let i = 0; i < 34; i += 1) {
        const x = (i * 97) % WIDTH
        const y = 500 + ((i * 53) % 135)
        if (x > 200 && x < 345) continue
        g.moveTo(x, y)
          .lineTo(x - 2, y - 8)
          .moveTo(x + 4, y)
          .lineTo(x + 6, y - 7)
      }
      g.stroke({ width: 1.8, ...shade(0.2), cap: "round" })
      for (let i = 0; i < 26; i += 1) {
        const x = (i * 71 + 12) % WIDTH
        const y = 508 + ((i * 41) % 126)
        if (x < 205 || x > 335) g.circle(x, y, 1.6 + (i % 3) * 0.5)
      }
      return g.fill(light(0.75))
    },
  },
  trunk: {
    top: 370,
    bottom: 562,
    grey: 0x676c7a,
    tones: [-0.2, 0.1],
    outline: (g) =>
      g
        .moveTo(102, 340)
        .bezierCurveTo(108, 440, 106, 510, 76, 558)
        .quadraticCurveTo(98, 548, 116, 562)
        .quadraticCurveTo(136, 546, 164, 560)
        .bezierCurveTo(134, 510, 132, 440, 140, 340)
        .closePath(),
    details: (g) =>
      g
        .moveTo(126, 340)
        .bezierCurveTo(120, 440, 122, 510, 134, 552)
        .quadraticCurveTo(150, 552, 164, 560)
        .bezierCurveTo(134, 510, 132, 440, 140, 340)
        .closePath()
        .fill(shade(0.22))
        .moveTo(110, 430)
        .bezierCurveTo(113, 470, 111, 500, 102, 530)
        .moveTo(117, 420)
        .lineTo(116, 470)
        .stroke({ width: 2, ...shade(0.22), cap: "round" })
        .ellipse(121, 486, 8.5, 10.5)
        .fill(shade(0.55)),
  },
  leaves: {
    top: 152,
    bottom: 402,
    grey: 0x747a8a,
    tones: [0.2, -0.26],
    outline: (g) =>
      LEAVES.reduce((all, [x, y, radius]) => all.circle(x, y, radius), g),
    details: (g) => {
      // Each lobe is round: lit from the upper left, with its shade behind it.
      for (const [x, y, radius] of LEAVES) {
        g.circle(x - radius * 0.16, y - radius * 0.18, radius * 0.76)
          .fill(light(0.07))
          .circle(x - radius * 0.28, y - radius * 0.32, radius * 0.46)
          .fill(light(0.08))
          .moveTo(
            x + Math.cos(-0.5) * radius * 0.86,
            y + Math.sin(-0.5) * radius * 0.86,
          )
          .arc(x, y, radius * 0.86, -0.5, 1.9)
          .stroke({ width: 5, ...shade(0.12), cap: "round" })
      }
      CLUMPS.forEach(({ x, y }, i) => {
        const isLit = x + y * 0.8 < 335
        const size = 5 + (i % 3) * 1.5
        g.moveTo(x - size, y + 2)
          .quadraticCurveTo(x, y - size, x + size, y + 2)
          .stroke({
            width: 3,
            cap: "round",
            ...(isLit ? light(0.34) : shade(0.17)),
          })
      })
      return g
    },
  },
  walls: {
    top: 412,
    bottom: 520,
    grey: 0x949cb0,
    tones: [0.14, -0.08],
    outline: (g) => g.rect(218, 408, 116, 112),
    details: (g) =>
      g
        .rect(218, 408, 116, 13)
        .fill(shade(0.2))
        .roundRect(259, 463, 30, 57, 12)
        .fill(shade(0.5))
        .circle(283, 494, 2)
        .fill(light(0.8))
        .rect(228, 436, 26, 28)
        .rect(298, 436, 26, 28)
        .fill(light(0.9))
        .rect(239.5, 436, 3, 28)
        .rect(228, 448.5, 26, 3)
        .rect(309.5, 436, 3, 28)
        .rect(298, 448.5, 26, 3)
        .rect(225, 464, 32, 4)
        .rect(295, 464, 32, 4)
        .fill(shade(0.35)),
  },
  roof: {
    top: 318,
    bottom: 414,
    grey: 0x6a707e,
    tones: [0.14, -0.1],
    outline: (g) =>
      g.poly([
        202, 414, 248, 336, 300, 336, 300, 318, 322, 318, 322, 369, 350, 414,
      ]),
    details: (g) => {
      g.rect(297, 316, 28, 8)
        .fill(shade(0.35))
        .poly([202, 414, 208, 403, 344, 403, 350, 414])
        .fill(shade(0.22))
      for (let row = 0; row < 4; row += 1) {
        const y = 346 + row * 15
        const half = 26 + (y - 336) * 0.6
        for (let x = 276 - half + 6; x < 262 + half; x += 15) {
          const start = x + (row % 2) * 6
          g.moveTo(start, y).quadraticCurveTo(start + 6, y + 9, start + 12, y)
        }
      }
      return g.stroke({ width: 2, ...shade(0.25), cap: "round" })
    },
  },
}
