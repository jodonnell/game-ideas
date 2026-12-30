import { Container, Graphics } from "pixi.js"
import type { Factory } from "../sim/factory"
import { PARTS } from "../sim/picture"
import { fade, paintOf } from "./paint"

/** Where the picture hangs. */
const FRAME = { x: 892, y: 20, width: 368, height: 640 } as const
const { width: WIDTH, height: HEIGHT } = FRAME

type PartId = (typeof PARTS)[number]["id"]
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

const LEAVES = [
  [118, 352, 50],
  [66, 330, 46],
  [168, 322, 48],
  [58, 268, 48],
  [178, 262, 46],
  [118, 276, 66],
  [92, 212, 48],
  [148, 210, 46],
] as const

const SHAPES: Readonly<Record<PartId, Shape>> = {
  sky: {
    top: 0,
    bottom: 440,
    grey: 0xc4c5ca,
    outline: (g) => g.rect(0, 0, WIDTH, HEIGHT),
    details: (g) =>
      g
        .rect(0, 250, WIDTH, 250)
        .fill(light(0.12))
        .rect(0, 340, WIDTH, 160)
        .fill(light(0.14))
        .ellipse(262, 98, 50, 17)
        .ellipse(240, 84, 24, 20)
        .ellipse(274, 78, 30, 26)
        .fill(light(0.85))
        .ellipse(318, 186, 38, 11)
        .ellipse(310, 176, 20, 15)
        .fill(light(0.7))
        .ellipse(46, 56, 40, 11)
        .ellipse(56, 45, 20, 15)
        .fill(light(0.7)),
  },
  hill: {
    top: 420,
    bottom: HEIGHT,
    grey: 0xa5a7ac,
    outline: (g) =>
      g
        .moveTo(0, 480)
        .bezierCurveTo(110, 410, 240, 420, WIDTH, 450)
        .lineTo(WIDTH, HEIGHT)
        .lineTo(0, HEIGHT)
        .closePath(),
    details: (g) =>
      g
        .moveTo(0, 580)
        .bezierCurveTo(120, 520, 240, 590, WIDTH, 540)
        .lineTo(WIDTH, HEIGHT)
        .lineTo(0, HEIGHT)
        .closePath()
        .fill(shade(0.08))
        .moveTo(262, 520)
        .bezierCurveTo(250, 560, 300, 580, 250, HEIGHT)
        .lineTo(310, HEIGHT)
        .bezierCurveTo(340, 580, 280, 560, 284, 520)
        .closePath()
        .fill(light(0.4)),
  },
  trunk: {
    top: 370,
    bottom: 560,
    grey: 0x7f8187,
    outline: (g) =>
      g
        .moveTo(102, 350)
        .bezierCurveTo(108, 440, 106, 510, 82, 556)
        .quadraticCurveTo(118, 546, 156, 558)
        .bezierCurveTo(132, 510, 130, 440, 138, 350)
        .closePath(),
    details: (g) =>
      g
        .moveTo(126, 350)
        .bezierCurveTo(120, 440, 122, 510, 130, 552)
        .lineTo(156, 558)
        .bezierCurveTo(132, 510, 130, 440, 138, 350)
        .closePath()
        .fill(shade(0.18)),
  },
  leaves: {
    top: 160,
    bottom: 402,
    grey: 0x94969c,
    outline: (g) =>
      LEAVES.reduce((all, [x, y, radius]) => all.circle(x, y, radius), g),
    details: (g) => {
      for (const [x, y, radius] of LEAVES) {
        g.circle(x - radius * 0.18, y - radius * 0.22, radius * 0.66).fill(
          light(0.1),
        )
      }
      return g
        .ellipse(118, 386, 40, 12)
        .ellipse(170, 352, 32, 12)
        .fill(shade(0.12))
    },
  },
  walls: {
    top: 412,
    bottom: 520,
    grey: 0xb9bbc0,
    outline: (g) => g.rect(218, 408, 116, 112),
    details: (g) =>
      g
        .rect(218, 408, 116, 14)
        .fill(shade(0.16))
        .roundRect(260, 464, 28, 56, 4)
        .fill(shade(0.45))
        .rect(230, 438, 24, 24)
        .rect(297, 438, 24, 24)
        .fill(light(0.85))
        .rect(240.5, 438, 3, 24)
        .rect(230, 448.5, 24, 3)
        .rect(307.5, 438, 3, 24)
        .rect(297, 448.5, 24, 3)
        .fill(shade(0.4)),
  },
  roof: {
    top: 318,
    bottom: 414,
    grey: 0x86888e,
    outline: (g) =>
      g.rect(300, 322, 20, 50).poly([202, 414, 250, 336, 302, 336, 350, 414]),
    details: (g) =>
      g
        .rect(296, 318, 28, 8)
        .fill(shade(0.3))
        .poly([202, 414, 209, 402, 343, 402, 350, 414])
        .fill(shade(0.2))
        .moveTo(236, 360)
        .lineTo(316, 360)
        .moveTo(222, 382)
        .lineTo(330, 382)
        .stroke({ width: 2, ...shade(0.2) }),
  },
}
/** From the back to the front. */
const ORDER = ["sky", "hill", "trunk", "leaves", "walls", "roof"] as const

/** A part all in one colour. */
const drawPart = (id: PartId, colour: number): Container => {
  const { outline, details } = SHAPES[id]
  const part = new Container()
  if (id !== "sky") {
    part.addChild(
      outline(new Graphics()).stroke({
        width: 5,
        color: fade(colour, 0x000000, 0.35),
        join: "round",
      }),
    )
  }
  part.addChild(outline(new Graphics()).fill(colour), details(new Graphics()))
  return part
}

const WAVE = 60
const drawWave = () => {
  const wave = new Graphics().moveTo(-2 * WAVE, 0)
  for (let x = -2 * WAVE; x < WIDTH + 2 * WAVE; x += WAVE) {
    wave
      .quadraticCurveTo(x + WAVE / 4, -9, x + WAVE / 2, 0)
      .quadraticCurveTo(x + (WAVE * 3) / 4, 9, x + WAVE, 0)
  }
  return wave
    .lineTo(WIDTH + 2 * WAVE, HEIGHT * 1.2)
    .lineTo(-2 * WAVE, HEIGHT * 1.2)
    .closePath()
    .fill(0xffffff)
}

export const createPicture = () => {
  const picture = new Container()
  picture.position.set(FRAME.x, FRAME.y)
  const edge = new Graphics()
    .rect(0, 0, WIDTH, HEIGHT)
    .stroke({ width: 10, color: 0xe9e6df, alignment: 0 })
    .rect(-10, -10, WIDTH + 20, HEIGHT + 20)
    .stroke({ width: 2, color: 0x000000, alpha: 0.25 })
  const clip = new Graphics().rect(0, 0, WIDTH, HEIGHT).fill(0xffffff)
  const canvas = new Container()
  canvas.mask = clip

  const parts = ORDER.map((id) => {
    const index = PARTS.findIndex((part) => part.id === id)
    const paint = drawPart(id, paintOf(PARTS[index].wants))
    const wave = drawWave()
    paint.mask = wave
    canvas.addChild(drawPart(id, SHAPES[id].grey), paint, wave)
    let level = 0
    let mud = 0
    return (factory: Factory, seconds: number) => {
      const { filled, wrong } = factory.parts[index]
      const share = filled / PARTS[index].amount
      level += (share - level) * 0.08
      mud += ((wrong ? 1 : 0) - mud) * 0.1
      const isFull = share === 1 && level > 0.995
      const { top, bottom } = SHAPES[id]
      paint.visible = level > 0.002
      paint.tint = fade(0xffffff, 0x9a8468, mud)
      if (isFull) {
        paint.mask = null
        wave.visible = false
        return
      }
      wave.x = -((seconds * 24) % WAVE)
      wave.y = bottom + 10 - level * (bottom - top + 20)
    }
  })
  picture.addChild(edge, clip, canvas)
  return {
    picture,
    draw: (factory: Factory, seconds: number) =>
      parts.forEach((draw) => draw(factory, seconds)),
  }
}

/** A small one of a part alone, in the colour it wants. */
export const drawIcon = (id: PartId, colour: number, size: number) => {
  const icon = new Container()
  const part = drawPart(id, colour)
  const { x, y, width, height } = part.getLocalBounds()
  part.position.set(-x - width / 2, -y - height / 2)
  icon.addChild(part)
  icon.scale.set(size / Math.max(width, height))
  return icon
}
