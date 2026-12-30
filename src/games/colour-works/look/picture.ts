import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import type { Factory } from "../sim/factory"
import { PARTS } from "../sim/picture"
import type { State } from "../sim/rules"
import {
  createApples,
  createBirds,
  createCloud,
  createLights,
  createOwl,
  createRainbow,
  createSheep,
  createSmoke,
  createSun,
} from "./life"
import { createHaze } from "./mist"
import { ease, type Moment } from "./moment"
import { fade, paintOf } from "./paint"
import { frameLeft } from "./panorama"
import { createVines } from "./vines"
import { drawStrokes } from "./strokes"
import { createSplats, isWrongComing } from "./splats"
import { fillOf, HEIGHT, PLACE, SHAPES, WIDTH, type PartId } from "./shapes"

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
        color: fade(colour, 0x000000, 0.4),
        join: "round",
      }),
    )
  }
  part.addChild(outline(new Graphics()).fill(fillOf(id, colour)))
  part.addChild(details(new Graphics()))
  return part
}

const WAVE = 60
/** The top of paint that rises: a line that goes up and down. */
const traceWave = () => {
  const wave = new Graphics().moveTo(-2 * WAVE, 0)
  for (let x = -2 * WAVE; x < WIDTH + 2 * WAVE; x += WAVE) {
    wave
      .quadraticCurveTo(x + WAVE / 4, -9, x + WAVE / 2, 0)
      .quadraticCurveTo(x + (WAVE * 3) / 4, 9, x + WAVE, 0)
  }
  return wave
}
const drawWave = () =>
  traceWave()
    .lineTo(WIDTH + 2 * WAVE, HEIGHT * 1.2)
    .lineTo(-2 * WAVE, HEIGHT * 1.2)
    .closePath()
    .fill(0xffffff)

const createPart = (id: PartId) => {
  const index = PARTS.findIndex((part) => part.id === id)
  const { outline, top, bottom, grey } = SHAPES[id]
  const part = new Container()
  let colour = paintOf(PARTS[index].wants)
  const paint = new Container()
  paint.addChild(drawPart(id, colour))
  const wave = drawWave()
  const surface = traceWave().stroke({ width: 7, color: 0xffffff, alpha: 0.4 })
  const clip = outline(new Graphics()).fill(0xffffff)
  surface.mask = clip
  paint.mask = wave
  part.addChild(drawPart(id, grey), paint, wave, surface, clip)
  const recolour = (fresh: number) => {
    colour = fresh
    for (const old of paint.removeChildren()) old.destroy({ children: true })
    paint.addChild(drawPart(id, colour))
  }
  const splats = createSplats(id)
  part.addChild(splats.splats)
  let level = 0
  let mud = 0
  return {
    id,
    part,
    draw(factory: Factory, moment: Moment) {
      const { filled, wrong } = factory.parts[index]
      const mixed = paintOf(factory.parts[index].paint)
      if (mixed !== colour) recolour(mixed)
      const { seconds } = moment
      splats.draw(wrong, isWrongComing(factory, index), moment)
      const age = moment.ages[index]
      const share = filled / PARTS[index].amount
      level = ease(level, share, 0.08, moment)
      mud = ease(mud, wrong ? 1 : 0, 0.1, moment)
      const isWhole = age !== null && level > 0.995
      paint.visible = level > 0.002
      paint.tint = fade(0xffffff, 0x9a8468, mud)
      if (isWhole) paint.mask = null
      wave.visible = !isWhole
      surface.visible = !isWhole && paint.visible
      wave.x = -((seconds * 24) % WAVE)
      wave.y = bottom + 12 - level * (bottom - top + 24)
      surface.position.copyFrom(wave.position)
      const flash = age === null ? 0 : Math.max(0, 1 - age / 40)
      if (id !== "sky" && id !== "hill") {
        const size = 1 + Math.sin(flash * Math.PI) * 0.06
        const middle = {
          x: id === "walls" || id === "roof" ? 276 : 118,
          y: bottom,
        }
        part.pivot.copyFrom(middle)
        part.position.copyFrom(middle)
        part.scale.set(size)
      }
      // The crown moves in the wind, once it is alive.
      if (id === "leaves" && age !== null) {
        part.rotation = Math.sin(seconds * 1.1) * 0.012
      }
    },
  }
}

/** What in the painted picture answers when it is poked. */
export type Poked = "sheep" | "owl" | "lamp" | "tree" | "cloud" | "sun"

export const createPicture = () => {
  const picture = new Container()
  picture.position.copyFrom(PLACE)
  const frame = new Graphics()
    .rect(-14, -11, WIDTH + 28, HEIGHT + 28)
    .fill({ color: 0x000000, alpha: 0.2 })
    .rect(-12, -12, WIDTH + 24, HEIGHT + 24)
    .fill(0xb9b4a8)
    .rect(-10, -10, WIDTH + 20, HEIGHT + 20)
    .fill(0xf0ede6)
    .rect(-3, -3, WIDTH + 6, HEIGHT + 6)
    .fill(0xb9b4a8)
  const clip = new Graphics().rect(0, 0, WIDTH, HEIGHT).fill(0xffffff)
  const canvas = new Container()
  canvas.mask = clip

  const parts = ORDER.map(createPart)
  const [sky, hill, ...rest] = parts
  const [, leaves] = rest
  const clouds = [
    createCloud(270, 100, 1),
    createCloud(60, 58, 0.7),
    createCloud(440, 180, 0.6),
  ]
  const rainbow = createRainbow()
  const smoke = createSmoke()
  const sun = createSun()
  const birds = createBirds()
  const apples = createApples()
  const sheep = createSheep()
  const owl = createOwl()
  const lights = createLights()
  const haze = createHaze(WIDTH, HEIGHT)
  leaves.part.addChild(...apples.map(({ apple }) => apple))
  canvas.addChild(
    sky.part,
    sun.sun,
    rainbow.rainbow,
    ...clouds.map(({ cloud }) => cloud),
    ...birds.birds,
    hill.part,
    drawStrokes(WIDTH, HEIGHT, 190),
    haze.haze,
    smoke.smoke,
    ...rest.map(({ part }) => part),
    owl.owl,
    ...lights.lights,
    sheep.sheep,
  )
  const vines = createVines()
  picture.addChild(frame, clip, canvas, vines.vines)

  let shaken = -Infinity
  const ageOf = (id: PartId, ages: readonly (number | null)[]) =>
    ages[PARTS.findIndex((part) => part.id === id)]
  return {
    picture,
    /** Pokes what is at a place in the field, if anything is, and says what. */
    poke({ x, y }: Vector, time: number): Poked | null {
      const at = { x: x - PLACE.x, y: y - PLACE.y }
      if (sheep.poke(at, time)) return "sheep"
      if (owl.poke(at, time)) return "owl"
      if (lights.poke(at)) return "lamp"
      if (Math.hypot(at.x - 118, at.y - 278) < 112) {
        apples.find(({ hangs }) => hangs(time))?.fall(time)
        shaken = time
        return "tree"
      }
      if (clouds.some(({ poke }) => poke(at, time))) return "cloud"
      return sun.poke(at, time) ? "sun" : null
    },
    draw({ factory }: State, moment: Moment) {
      const { ages, seconds, sinceEnd, time } = moment
      for (const part of parts) part.draw(factory, moment)
      const left = frameLeft(moment)
      const isOpen = left === 0
      for (const { draw } of clouds) draw(ageOf("sky", ages), isOpen, moment)
      smoke.draw(ageOf("roof", ages) !== null, seconds)
      birds.draw(ageOf("sky", ages))
      sheep.draw(ageOf("hill", ages), isOpen, moment)
      owl.draw(ageOf("trunk", ages), moment)
      lights.draw(ageOf("walls", ages))
      haze.draw(moment)
      frame.alpha = left
      vines.draw(moment)
      vines.vines.alpha = left
      // All that moves in it can go anywhere then.
      if (isOpen && canvas.mask) {
        canvas.mask = null
        hill.part.mask = clip
      }
      sun.draw(sinceEnd, moment)
      for (const apple of apples) apple.draw(sinceEnd, time)
      const shaking = Math.max(0, 1 - (time - shaken) / 30)
      leaves.part.rotation += Math.sin(time * 0.9) * shaking * 0.02
      rainbow.draw(sinceEnd)
    },
  }
}

/** Where in the field a part has its middle. */
export const middleOf = (id: PartId): Vector => {
  const { top, bottom } = SHAPES[id]
  const x = {
    sky: 184,
    hill: 184,
    trunk: 118,
    leaves: 118,
    walls: 276,
    roof: 276,
  }
  // In the open sky, not behind the tree.
  const y = id === "sky" ? 70 : (top + bottom) / 2
  return { x: PLACE.x + x[id], y: PLACE.y + y }
}

/** A small one of a part alone, in the colour it wants. */
export const drawIcon = (id: PartId, colour: number, size: number) => {
  const icon = new Container()
  if (id === "sky") {
    const half = size / 2
    icon.addChild(
      new Graphics()
        .roundRect(-half, -half, size, size, 9)
        .fill(colour)
        .ellipse(0, 6, 13, 4.5)
        .ellipse(-5, 2, 6, 5)
        .ellipse(3, 0, 7, 6.5)
        .fill(0xffffff),
    )
    return icon
  }
  const part = drawPart(id, colour)
  const { x, y, width, height } = part.getLocalBounds()
  const scale = size / Math.max(width, height)
  part.scale.set(scale)
  part.position.set(-(x + width / 2) * scale, -(y + height / 2) * scale)
  icon.addChild(part)
  return icon
}
