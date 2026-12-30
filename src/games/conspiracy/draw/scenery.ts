import { Container, FillGradient, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { PARTS } from "../sim/score"
import { GROUND, MARGIN, RIGHT } from "./place"
import { createLandmarks } from "./landmarks"
import { createLights } from "./lights"
import { createWalker } from "./marchers"
import { mixColors, type paletteAt } from "./palette"
import type { Playing } from "./playing"
import { cut, mix, ramp, scatter } from "./shapes"

type Palette = ReturnType<typeof paletteAt>

const WHITE = 0xffffff
/** On a white shape, it is the same colour as the shape, but darker. */
const SHADE = 0xd2d2dc
const DEEP = 0xa8a8b8

type Layer = Readonly<{
  container: Container
  scroll: (camera: number) => void
  tint: (color: number) => void
}>

const CHUNKS = 4

/** A strip that goes on forever: a few pieces in turn. */
const createLayer = (
  parallax: number,
  width: number,
  drawChunk: (graphics: Graphics, width: number, salt: number) => void,
): Layer => {
  const container = new Container()
  const chunks = Array.from({ length: CHUNKS }, (_, i) => {
    const graphics = new Graphics()
    drawChunk(graphics, width, i + 1)
    container.addChild(graphics)
    return graphics
  })
  const all = width * CHUNKS
  return {
    container,
    scroll(camera) {
      const from = camera * parallax
      chunks.forEach((chunk, i) => {
        const place = i * width - from
        // As it leaves on the left, it comes back on the right.
        chunk.x = place - all * Math.floor((place + width + MARGIN) / all)
        chunk.visible = chunk.x < RIGHT
      })
    },
    tint(color) {
      for (const chunk of chunks) chunk.tint = color
    },
  }
}

/** Short cuts of a knife, which give a shape some weight. */
const hatch = (
  graphics: Graphics,
  x: number,
  y: number,
  length: number,
  count: number,
  salt: number,
  color = SHADE,
) => {
  for (let i = 0; i < count; i += 1) {
    const from = y + i * 13 + 5 * scatter(i, salt)
    const long =
      length * (1 - i / (count + 1)) * mix(0.6, 1, scatter(i, salt + 3))
    graphics.poly([x, from, x + long, from + 5, x + 2, from + 5])
  }
  graphics.fill(color)
}

const BOTTOM = FIELD.height + MARGIN

/** A crag that stands, or hangs if its height is less than none. */
const crag = (
  graphics: Graphics,
  x: number,
  base: number,
  width: number,
  height: number,
  salt: number,
) => {
  const lean = (scatter(salt, 5) - 0.5) * 0.4 * width
  graphics
    .poly(
      cut(
        [
          { x: x - width / 2, y: base },
          { x: x - width * 0.3, y: base - height * 0.45 },
          { x: x + lean - width * 0.08, y: base - height },
          { x: x + lean + width * 0.1, y: base - height * 0.93 },
          { x: x + width * 0.27, y: base - height * 0.4 },
          { x: x + width / 2, y: base },
        ],
        Math.min(18, width * 0.12),
        salt,
      ),
    )
    .fill(WHITE)
}

const drawFar = (graphics: Graphics, width: number, salt: number) => {
  graphics.rect(-2, GROUND - 90, width + 4, BOTTOM - GROUND + 90).fill(WHITE)
  for (let i = 0; i < 5; i += 1) {
    const x = ((i + 0.5) * width) / 5
    const place = salt * 10 + i
    crag(graphics, x, GROUND - 60, 190, 130 + 210 * scatter(place), place)
  }
}

/** A roof that comes down to about `y`. Its ends fit the ones of the next piece. */
const drawCeiling = (
  graphics: Graphics,
  width: number,
  y: number,
  rough: number,
  salt: number,
) => {
  const points = Array.from({ length: 10 }, (_, i) => ({
    x: (i * width) / 9,
    y: y + (i % 9 === 0 ? 0 : rough * (scatter(salt, i + 40) - 0.3)),
  }))
  graphics
    .poly([
      ...cut(points, 12, salt),
      // Its upper side is seen when all of it falls.
      ...cut(
        [
          { x: width + 1, y: -MARGIN - 40 },
          { x: width * 0.7, y: -MARGIN - 110 },
          { x: width * 0.55, y: -MARGIN - 30 },
          { x: width * 0.3, y: -MARGIN - 150 },
          { x: -1, y: -MARGIN - 40 },
        ],
        46,
        salt + 60,
        60,
      ),
    ])
    .fill(WHITE)
}

/** What hangs from the roof at the back. */
const drawRoof = (graphics: Graphics, width: number, salt: number) => {
  for (let i = 0; i < 5; i += 1) {
    const place = salt * 10 + i + 50
    const x = ((i + 0.8) * width) / 5
    crag(graphics, x, -MARGIN, 150, -170 - 150 * scatter(place, 2), place)
  }
}

/** Pillars that hold up the roof, with holes for someone to look out of. */
const drawMiddle = (graphics: Graphics, width: number, salt: number) => {
  graphics.rect(-2, GROUND - 40, width + 4, BOTTOM - GROUND + 40).fill(WHITE)
  drawCeiling(graphics, width, 40, 34, salt)
  for (let i = 0; i < 2; i += 1) {
    const x = width * (0.25 + 0.5 * i) + 80 * (scatter(salt, i) - 0.5)
    const thick = 62 + 40 * scatter(salt + i, 4)
    graphics
      .poly(
        cut(
          [
            { x: x - thick * 1.7, y: -MARGIN },
            { x: x - thick * 0.75, y: 150 },
            { x: x - thick * 0.55, y: 330 },
            { x: x - thick * 1.4, y: BOTTOM },
            { x: x + thick * 1.5, y: BOTTOM },
            { x: x + thick * 0.6, y: 320 },
            { x: x + thick * 0.8, y: 130 },
            { x: x + thick * 1.8, y: -MARGIN },
          ],
          16,
          salt * 5 + i,
        ),
      )
      .fill(WHITE)
    const y = 150 + 190 * scatter(salt, i + 7)
    hatch(
      graphics,
      x - thick * 0.6,
      y - 60 * scatter(salt, i + 11),
      thick * mix(0.4, 0.8, scatter(salt, i + 13)),
      5 + Math.round(9 * scatter(salt, i + 17)),
      salt + i,
    )
    // Only some have a hole.
    if (scatter(salt, i + 19) > 0.6) {
      graphics.ellipse(x + 6, y + 130, 20, 27).fill(DEEP)
    }
  }
  for (let i = 0; i < 4; i += 1) {
    const place = salt * 7 + i
    crag(
      graphics,
      (i + 0.4) * (width / 4),
      -20,
      70,
      -80 - 90 * scatter(place),
      place,
    )
  }
}

const drawNear = (graphics: Graphics, width: number, salt: number) => {
  const points = Array.from({ length: 9 }, (_, i) => ({
    x: (i * width) / 8,
    // The ends of all pieces are as high, so that they fit together.
    y: GROUND - (i % 8 === 0 ? 40 : 25 + 75 * scatter(salt, i)),
  }))
  graphics
    .poly([...cut(points, 14, salt + 20), width + 1, BOTTOM, -1, BOTTOM])
    .fill(WHITE)
  points.slice(1, -1).forEach(({ x, y }, i) => {
    hatch(graphics, x - 4, y + 12, 44, 4, salt * 9 + i)
  })
}

const drawGround = (graphics: Graphics, width: number, salt: number) => {
  const points = Array.from({ length: 13 }, (_, i) => ({
    x: (i * width) / 12,
    y: GROUND + (i % 12 === 0 ? 2 : 5 * scatter(salt, i)),
  }))
  graphics
    .poly([...cut(points, 4, salt), width + 1, BOTTOM, -1, BOTTOM])
    .fill(WHITE)
}

/** A way under the way, that the runner knows nothing about. */
const TUNNEL = { top: GROUND + 32, floor: GROUND + 104 }
const drawTunnel = (graphics: Graphics, width: number, salt: number) => {
  const side = (y: number, rough: number, place: number) =>
    cut(
      Array.from({ length: 11 }, (_, i) => ({
        x: (i * width) / 10 + (i === 10 ? 1 : 0),
        y: y + (i % 10 === 0 ? 0 : rough * (scatter(salt, i + place) - 0.5)),
      })),
      5,
      salt + place,
    )
  const floor = side(TUNNEL.floor, 5, 40)
  const back: number[] = []
  for (let i = floor.length - 2; i >= 0; i -= 2) {
    back.push(floor[i], floor[i + 1])
  }
  graphics.poly([...side(TUNNEL.top, 15, 20), ...back]).fill(WHITE)
}

/** Whatever else has got lost in there: it is a kitchen, after all. */
const drawBuried = (graphics: Graphics, width: number, salt: number) => {
  for (let i = 0; i < 5; i += 1) {
    const x = ((i + 0.2 + 0.6 * scatter(salt, i + 3)) * width) / 5
    const y = TUNNEL.top - 9
    const lean = 14 * (scatter(salt, i + 8) - 0.5)
    const what = Math.floor(scatter(salt, i + 13) * 4)
    // They stick out of the roof of the tunnel.
    if (what === 0) {
      graphics
        .moveTo(x, y)
        .lineTo(x + lean, y + 22)
        .stroke({ width: 5, color: WHITE, cap: "round" })
        .ellipse(x + lean * 1.4, y + 30, 8, 11)
        .fill(WHITE)
    } else if (what === 1) {
      for (const aside of [-7, 0, 7]) {
        graphics
          .moveTo(x + lean * 0.6 + aside, y + 16)
          .lineTo(x + lean + aside, y + 34)
      }
      graphics
        .moveTo(x, y)
        .lineTo(x + lean * 0.6, y + 16)
        .moveTo(x + lean * 0.6 - 7, y + 16)
        .lineTo(x + lean * 0.6 + 7, y + 16)
        .stroke({ width: 4, color: WHITE, cap: "round" })
    } else if (what === 2) {
      // A root
      graphics
        .moveTo(x, y - 6)
        .quadraticCurveTo(x + lean, y + 14, x - lean, y + 30)
        .moveTo(x + 9, y - 4)
        .quadraticCurveTo(x + 14 + lean, y + 8, x + 11, y + 19)
        .stroke({ width: 4, color: WHITE, cap: "round" })
    } else {
      // Half a cup
      graphics
        .poly([x - 16, y - 2, x + 16, y - 2, x + 10, y + 19, x - 10, y + 19])
        .fill(WHITE)
        .circle(x + 17, y + 6, 7)
        .stroke({ width: 4, color: WHITE })
    }
  }
  // Pebbles, and bones, in the layers above and below
  for (let i = 0; i < 12; i += 1) {
    const x = scatter(salt, i + 30) * width
    const isBelow = i % 3 !== 0
    const y = isBelow
      ? TUNNEL.floor + 12 + 60 * scatter(salt, i + 60)
      : GROUND + 15 + 7 * scatter(salt, i + 60)
    const long = 8 + 22 * scatter(salt, i + 90)
    if (isBelow && i % 4 === 1) {
      graphics
        .moveTo(x, y)
        .lineTo(x + 30, y + 5)
        .stroke({ width: 5, color: WHITE })
        .circle(x - 1, y - 3, 4)
        .circle(x - 1, y + 3, 4)
        .circle(x + 31, y + 2, 4)
        .circle(x + 31, y + 8, 4)
    } else
      graphics.poly([x, y, x + long, y + 2, x + long - 5, y + 7, x + 3, y + 5])
    graphics.fill(WHITE)
  }
}

/** What lies on the ground, in the colour that light has on it. */
const drawEdge = (graphics: Graphics, width: number, salt: number) => {
  graphics
    .poly([
      ...cut(
        Array.from({ length: 13 }, (_, i) => ({
          x: (i * width) / 12,
          y: GROUND + (i % 12 === 0 ? 2 : 5 * scatter(salt, i)),
        })),
        4,
        salt,
      ),
      width + 1,
      GROUND + 10,
      -1,
      GROUND + 10,
    ])
    .fill(WHITE)
}

/** Dark shapes right in front, at the edges only. */
const drawFront = (graphics: Graphics, width: number, salt: number) => {
  drawCeiling(graphics, width, 14, 26, salt + 9)
  for (let i = 0; i < 5; i += 1) {
    const place = salt * 3 + i
    crag(
      graphics,
      (i + 0.5) * (width / 5),
      0,
      130,
      -24 - 66 * scatter(place, 8),
      place,
    )
  }
}

/** Where the first of those below is, and how far they are apart. */
const MARCH = { from: 128, apart: 184, size: 0.62 }

/** How fast the pillars go by, of how fast the ground does. */
const HALL = 0.35

export const createScenery = () => {
  const behind = new Container()
  const front = new Container()

  const low = new Graphics()
    .rect(-MARGIN, -MARGIN, FIELD.width + 2 * MARGIN, FIELD.height + 2 * MARGIN)
    .fill(WHITE)
  const high = new Graphics()
    .rect(-MARGIN, -MARGIN, FIELD.width + 2 * MARGIN, FIELD.height + 2 * MARGIN)
    .fill(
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
  const far = createLayer(0.12, 700, drawFar)
  const roof = createLayer(0.12, 700, drawRoof)
  const sun = new Graphics()
    .circle(0, 0, 210)
    .fill({ color: 0xfff4d0, alpha: 0.35 })
    .circle(0, 0, 150)
    .fill(0xfff4d0)
  const middle = createLayer(HALL, 640, drawMiddle)
  const near = createLayer(0.62, 620, drawNear)
  const ground = createLayer(1, 760, drawGround)
  const tunnel = createLayer(1, 760, drawTunnel)
  const buried = createLayer(1, 760, drawBuried)
  const edge = createLayer(1, 760, drawEdge)
  /** Those who go the same way, below */
  const marchers = PARTS.map(({ name }) => {
    const walker = createWalker(name)
    walker.container.scale.set(MARCH.size)
    return { ...walker, name }
  })
  const march = new Container()
  march.addChild(...marchers.map(({ container }) => container))
  const dark = createLayer(1.35, 720, drawFront)
  /** Where the one who lives in the mountain is, and those who help him. */
  const king = new Container()
  const crowd = new Container()
  const landmarks = createLandmarks()
  const lights = createLights()
  // All that stands or falls with the pillars
  const hall = new Container()
  hall.addChild(middle.container, landmarks.container, lights.wall)
  behind.addChild(
    low,
    high,
    sun,
    far.container,
    roof.container,
    lights.sky,
    king,
    hall,
    lights.ridge,
    crowd,
    near.container,
    ground.container,
    tunnel.container,
    buried.container,
    march,
    edge.container,
    lights.air,
  )
  front.addChild(dark.container)

  return {
    behind,
    front,
    king,
    crowd,
    draw(
      camera: number,
      palette: Palette,
      beat: number,
      wildness: number,
      playing: Playing,
      /** How many steps they have taken, two feet for each */
      stride: number,
      /**
       * How far the pillars have come down, how much those below only want to get
       * out as well, and how far they got out.
       */
      {
        ruin,
        panic,
        escape,
      }: Readonly<{ ruin: number; panic: number; escape: number }>,
    ) {
      low.tint = palette.low
      high.tint = palette.high
      far.tint(palette.far)
      roof.tint(palette.far)
      middle.tint(palette.middle)
      near.tint(palette.near)
      const soil = mixColors(palette.ground, palette.middle, 0.5)
      ground.tint(soil)
      tunnel.tint(mixColors(palette.ground, 0x000000, 0.25))
      buried.tint(mixColors(soil, palette.rim, 0.2))
      const shade = mixColors(palette.ground, palette.middle, 0.72)
      marchers.forEach(({ container, draw, name }, i) => {
        // They keep up with the runner, more or less.
        const x =
          MARCH.from +
          (i + 0.5 * (scatter(i, 93) - 0.5)) * MARCH.apart +
          mix(16, 62, panic) * Math.sin(beat * 0.21 + i * 2)
        const hop = 13 * panic * Math.abs(Math.sin((stride + i * 0.37) * 6.28))
        const share = playing.share[name]
        const energy = share * playing.energy[name]
        container.position.set(x, TUNNEL.floor + 3 - 4 * energy - hop)
        container.rotation = 0.17 * panic
        draw(stride + i * 0.37, shade, 0.13 + 0.36 * share + 0.25 * energy)
      })
      march.alpha = 1 - escape
      edge.tint(palette.rim)
      dark.tint(palette.ground)
      for (const layer of [
        far,
        roof,
        middle,
        near,
        ground,
        tunnel,
        buried,
        edge,
        dark,
      ]) {
        layer.scroll(camera)
      }
      landmarks.draw(
        camera * HALL,
        beat,
        mixColors(
          palette.middle,
          palette.rim,
          mix(0.27, 0.1, playing.fullness),
        ),
        // Without music, nothing but the spoon has a colour of its own.
        mix(0.06, 0.5, ramp(playing.fullness, 0, 1 / 6)) *
          mix(1, 0.24, ramp(playing.fullness, 1 / 3, 1)),
        palette.glow,
        0.55 + 0.4 * playing.fullness,
      )
      lights.draw(camera, beat, palette, playing, ruin)
      // Out there, the sun is enough.
      lights.sky.alpha = 1 - escape
      lights.air.alpha = 1 - escape
      // The whole mountain sways to it, more and more.
      const sway = Math.sin((beat * Math.PI) / 2) * wildness
      hall.skew.x = 0.05 * sway
      hall.x = -0.05 * sway * 300
      hall.y = 1000 * ruin ** 2
      hall.visible = ruin < 1
      far.container.y = 7 * wildness * Math.sin(beat * Math.PI)
      roof.container.y = far.container.y - 420 * escape
      dark.container.y = -160 * escape
      sun.visible = escape > 0
      sun.position.set(900, mix(760, 330, escape))
    },
  }
}
