import { FillGradient, type Graphics } from "pixi.js"
import type { PARTS } from "../sim/picture"

/** How big the picture is. */
export const WIDTH = 368
export const HEIGHT = 640

export type PartId = (typeof PARTS)[number]["id"]
type Shape = Readonly<{
  /** Between these its paint rises. */
  top: number
  bottom: number
  /** Its grey, before it is painted. */
  grey: number
  outline: (g: Graphics) => Graphics
  /** Light and shade, which is on the grey and on the paint. */
  details: (g: Graphics) => Graphics
}>

const light = (alpha: number) => ({ color: 0xffffff, alpha })
const shade = (alpha: number) => ({ color: 0x000000, alpha })

/** Light or shade that comes on from one height to another. */
const down = (from: number, to: number, start: string, end: string) =>
  new FillGradient({
    type: "linear",
    start: { x: 0, y: from },
    end: { x: 0, y: to },
    textureSpace: "global",
    colorStops: [
      { offset: 0, color: start },
      { offset: 1, color: end },
    ],
  })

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

/** Clumps of leaves that catch the light, seeming to be at random. */
const CLUMPS = Array.from({ length: 46 }, (_, i) => {
  const angle = i * 2.4
  const far = Math.sqrt(i / 46)
  return {
    x: 116 + Math.cos(angle) * far * 88,
    y: 270 + Math.sin(angle) * far * 104,
  }
})

export const SHAPES: Readonly<Record<PartId, Shape>> = {
  sky: {
    top: 0,
    bottom: 480,
    grey: 0xbfc1c7,
    outline: (g) => g.rect(0, 0, WIDTH, HEIGHT),
    details: (g) =>
      g
        .rect(0, 0, WIDTH, 480)
        .fill(down(0, 480, "rgba(0,0,40,0.12)", "rgba(255,255,255,0.78)")),
  },
  hill: {
    top: 420,
    bottom: HEIGHT,
    grey: 0x9d9fa5,
    outline: (g) =>
      g
        .moveTo(0, 482)
        .bezierCurveTo(110, 412, 240, 422, WIDTH, 452)
        .lineTo(WIDTH, HEIGHT)
        .lineTo(0, HEIGHT)
        .closePath(),
    details: (g) => {
      g.moveTo(0, 482)
        .bezierCurveTo(110, 412, 240, 422, WIDTH, 452)
        .lineTo(WIDTH, 540)
        .bezierCurveTo(240, 590, 120, 520, 0, 580)
        .closePath()
        .fill(down(420, 580, "rgba(255,255,255,0.3)", "rgba(255,255,255,0)"))
        .moveTo(0, 580)
        .bezierCurveTo(120, 520, 240, 590, WIDTH, 540)
        .lineTo(WIDTH, HEIGHT)
        .lineTo(0, HEIGHT)
        .closePath()
        .fill(down(540, HEIGHT, "rgba(0,0,0,0.04)", "rgba(0,0,0,0.2)"))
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
      return g.stroke({ width: 1.8, ...shade(0.18), cap: "round" })
    },
  },
  trunk: {
    top: 370,
    bottom: 562,
    grey: 0x7b7d83,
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
        .ellipse(121, 488, 5, 8)
        .fill(shade(0.4)),
  },
  leaves: {
    top: 152,
    bottom: 402,
    grey: 0x8b8d93,
    outline: (g) =>
      LEAVES.reduce((all, [x, y, radius]) => all.circle(x, y, radius), g),
    details: (g) => {
      for (const { x, y } of CLUMPS) {
        const isLit = x + y * 0.8 < 325
        g.moveTo(x - 9, y + 3)
          .quadraticCurveTo(x, y - 9, x + 9, y + 3)
          .stroke({
            width: 4,
            cap: "round",
            ...(isLit ? light(0.28) : shade(0.13)),
          })
      }
      return g
        .ellipse(118, 388, 38, 12)
        .ellipse(176, 356, 26, 12)
        .fill(shade(0.14))
    },
  },
  walls: {
    top: 412,
    bottom: 520,
    grey: 0xb3b5ba,
    outline: (g) => g.rect(218, 408, 116, 112),
    details: (g) =>
      g
        .rect(218, 408, 116, 112)
        .fill(down(408, 520, "rgba(255,255,255,0.25)", "rgba(0,0,0,0.1)"))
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
    grey: 0x7f8187,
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
