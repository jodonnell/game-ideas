import { Container, FillGradient, Graphics, GraphicsContext } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import type { Part } from "../sim/score"
import { PART_COLORS, type Playing } from "./playing"
import { mixColors, type paletteAt } from "./palette"
import { GROUND, MARGIN, RIGHT } from "./place"
import { clamp, mix, scatter } from "./shapes"

type Palette = ReturnType<typeof paletteAt>

/** How many places in the roof let the day in, and how far apart */
const BEAMS = 5
const BEAMS_APART = 380
/** How far one reaches to the right at most */
const BEAM_WIDE = 280

/** A soft round light, 1 wide to each side. It is shared by all of them. */
const createGlowShape = () =>
  new GraphicsContext().circle(0, 0, 100).fill(
    new FillGradient({
      type: "radial",
      center: { x: 0.5, y: 0.5 },
      innerRadius: 0,
      outerCenter: { x: 0.5, y: 0.5 },
      outerRadius: 0.5,
      colorStops: [
        { offset: 0, color: "rgba(255,255,255,0.9)" },
        { offset: 0.35, color: "rgba(255,255,255,0.32)" },
        { offset: 1, color: "rgba(255,255,255,0)" },
      ],
    }),
  )

const createGlow = (shape: GraphicsContext, color: number) => {
  const glow = new Graphics(shape)
  glow.tint = color
  glow.blendMode = "add"
  return glow
}

type Slot<T> = Readonly<{ container: Container }> & T

/**
 * Things that stand along the way, always so far apart. There are only as many as fit
 * on the screen, and the ones that are left behind come again.
 */
const createRow = <T>(
  apart: number,
  parallax: number,
  create: (i: number) => Slot<T>,
) => {
  const container = new Container()
  const count = Math.ceil((RIGHT + MARGIN + 2 * apart) / apart)
  const slots = Array.from({ length: count }, (_, i) => create(i))
  container.addChild(...slots.map((slot) => slot.container))
  return {
    container,
    each(camera: number, draw: (slot: Slot<T>, place: number) => void) {
      const passed = camera * parallax
      const first = Math.floor((passed - MARGIN - apart) / apart)
      for (let i = 0; i < count; i += 1) {
        const place = first + i
        const slot = slots[((place % count) + count) % count]
        slot.container.x =
          (place + 0.7 * (scatter(place, 5) - 0.5)) * apart - passed
        draw(slot, place)
      }
    },
  }
}

/**
 * The light in the mountain. Each instrument has things that shine when it plays, and
 * they are dark when it doesn't, so that the music can be seen to fill the hall.
 */
export const createLights = (
  /** Whether there are walls and a ridge, for all that stands there */
  isInside = true,
) => {
  const glowShape = createGlowShape()
  /** Behind everything that stands, on the walls, on the ridge, and in the air. */
  const sky = new Container()
  const wall = new Container()
  const ridge = new Container()
  const air = new Container()

  // The bows are waves of light that go through the hall.
  const waves = [0, 1, 2].map(() => {
    const wave = new Graphics()
    wave.blendMode = "add"
    sky.addChild(wave)
    return wave
  })
  // The horns are the day that comes in where the roof has cracks. It all comes from
  // the same side, and stays where the crack is.
  const beams = Array.from({ length: BEAMS }, (_, i) => {
    const beam = new Graphics()
    let x = 0
    for (let k = 0; k < 3; k += 1) {
      const wide = 10 + 58 * scatter(i, k + 90) ** 2
      const long = 420 + 330 * scatter(i, k + 94)
      const slant = 0.42 * long
      beam.poly([
        x,
        0,
        x + wide,
        0,
        x + 1.5 * wide - slant,
        long,
        x - slant,
        long,
      ])
      x += wide + 8 + 30 * scatter(i, k + 98)
    }
    beam.fill(
      new FillGradient({
        type: "linear",
        start: { x: 0, y: 0 },
        end: { x: 0, y: 1 },
        colorStops: [
          { offset: 0, color: "rgba(255,255,255,0.75)" },
          { offset: 1, color: "rgba(255,255,255,0)" },
        ],
      }),
    )
    beam.y = -40
    beam.tint = PART_COLORS.horns
    beam.blendMode = "add"
    sky.addChild(beam)
    return beam
  })

  // The plucked strings are crystals on the walls.
  const crystals = createRow(230, 0.35, (i) => {
    const container = new Container()
    const stone = new Graphics()
    const shine = new Graphics()
    for (let k = 0; k < 4; k += 1) {
      const angle = [-0.62, -0.2, 0.16, 0.6][k] + 0.12 * scatter(i, k)
      const long = [40, 78, 58, 34][k] * (0.8 + 0.5 * scatter(i, k + 5))
      const [x, y] = [Math.sin(angle), -Math.cos(angle)]
      const [aside, along] = [Math.cos(angle) * 11, Math.sin(angle) * 11]
      stone.poly([
        -aside,
        -along,
        x * long * 0.75 - aside,
        y * long * 0.75 - along,
        x * long,
        y * long,
        x * long * 0.75 + aside,
        y * long * 0.75 + along,
        aside,
        along,
      ])
      // The side on which light falls
      shine.poly([
        -aside * 0.8,
        -along * 0.8,
        x * long * 0.75 - aside * 0.8,
        y * long * 0.75 - along * 0.8,
        x * long * 0.95,
        y * long * 0.95,
        x * long * 0.72 - aside * 0.1,
        y * long * 0.72 - along * 0.1,
        -aside * 0.1,
        -along * 0.1,
      ])
    }
    stone.fill(0xffffff)
    shine.fill(0xffffff)
    const glow = createGlow(glowShape, PART_COLORS.plucks)
    container.addChild(glow, stone, shine)
    return { container, stone, shine, glow }
  })
  wall.addChild(crystals.container)

  // The bassoon is mushrooms, who puff themselves up with each note.
  const mushrooms = createRow(290, 0.62, (i) => {
    const container = new Container()
    const glow = createGlow(glowShape, PART_COLORS.bassoon)
    const caps = [0, 1, 2].map((k) => {
      const cap = new Container()
      const tall = [66, 42, 30][k] + 12 * scatter(i, k)
      const wide = [40, 28, 21][k]
      const stem = new Graphics()
        .poly([-6, 0, -5, -tall, 5, -tall, 7, 0])
        .fill(0xffffff)
      const hat = new Graphics()
        .moveTo(-wide, 0)
        .bezierCurveTo(-wide, -wide * 1.1, wide, -wide * 1.1, wide, 0)
        .quadraticCurveTo(0, wide * 0.3, -wide, 0)
        .fill(0xffffff)
      const spots = new Graphics()
        .ellipse(-wide * 0.4, -wide * 0.36, wide * 0.16, wide * 0.12)
        .ellipse(wide * 0.1, -wide * 0.56, wide * 0.2, wide * 0.13)
        .ellipse(wide * 0.52, -wide * 0.28, wide * 0.13, wide * 0.1)
        .fill(0xffffff)
      hat.y = -tall
      spots.y = -tall
      cap.x = [0, 38, -34][k]
      cap.addChild(stem, hat, spots)
      container.addChild(cap)
      return { cap, stem, hat, spots }
    })
    container.addChildAt(glow, 0)
    return { container, caps, glow }
  })
  // The drums are fires in bowls.
  const fires = createRow(520, 0.62, (i) => {
    const container = new Container()
    const glow = createGlow(glowShape, PART_COLORS.drums)
    const flame = new Graphics()
    const bowl = new Graphics()
      .poly([-6, 0, -9, 90, 9, 90, 6, 0])
      .poly([-38, -26, 38, -26, 22, 4, -22, 4])
      .fill(0xffffff)
    container.addChild(glow, flame, bowl)
    return { container, flame, bowl, glow, salt: scatter(i, 3) }
  })
  ridge.addChild(fires.container, mushrooms.container)

  // The cymbal is glitter that comes down from the sky, and inside there are embers.
  const glitter = new Graphics()
  glitter.blendMode = "add"
  air.addChild(glitter)

  /** In a crowd of the same things, every other one answers. */
  const inTurn = (playing: Playing, part: Part, place: number) =>
    playing.energy[part] *
    ((((playing.count[part] + place) % 2) + 2) % 2 === 0 ? 1 : 0.35)

  const drawInside = (
    camera: number,
    beat: number,
    palette: Palette,
    playing: Playing,
    room: number,
  ) => {
    const { share, energy } = playing
    const asleep = mixColors(palette.middle, palette.far, 0.6)
    crystals.each(camera, (slot, place) => {
      const now = inTurn(playing, "plucks", place)
      const isHanging = scatter(place, 12) > 0.6
      slot.container.y = isHanging
        ? 44 + 30 * scatter(place, 13)
        : // Or out of the hills, where they stand on something
          GROUND - 92 + 26 * scatter(place, 14)
      slot.container.rotation = isHanging
        ? Math.PI
        : (scatter(place, 15) - 0.5) * 0.7
      slot.container.scale.set(0.7 + 0.6 * scatter(place, 16) + 0.08 * now)
      // They grow out of the walls as the strings join in.
      slot.container.visible = share.plucks > 0.01
      slot.container.alpha = clamp(2 * share.plucks)
      const lit = share.plucks * (0.5 + 0.5 * now)
      slot.stone.tint = mixColors(asleep, PART_COLORS.plucks, 0.8 * lit)
      slot.shine.tint = mixColors(asleep, 0xf2ffe0, lit)
      slot.shine.alpha = 0.3 + 0.7 * lit
      slot.glow.alpha = share.plucks * (0.26 + 0.5 * now)
      slot.glow.scale.set(1 + 0.45 * now)
      slot.glow.y = -30
    })

    const dark = mixColors(palette.near, palette.middle, 0.7)
    mushrooms.each(camera, (slot, place) => {
      const now = energy.bassoon
      slot.container.y = GROUND - 58 + 22 * scatter(place, 22) + 46 * room
      slot.container.scale.set(0.8 + 0.5 * scatter(place, 23))
      const lit = share.bassoon * (0.55 + 0.45 * now)
      slot.caps.forEach(({ cap, stem, hat, spots }, i) => {
        cap.scale.set(
          1 + 0.16 * now * share.bassoon,
          1 +
            0.03 * Math.sin(beat * Math.PI + i + place) -
            0.14 * now * share.bassoon * (i % 2 === 0 ? 1 : -1),
        )
        stem.tint = mixColors(dark, 0xffd9a8, 0.55 * lit)
        hat.tint = mixColors(dark, PART_COLORS.bassoon, lit)
        spots.tint = mixColors(dark, 0xfff0cf, clamp(1.2 * lit))
      })
      slot.glow.position.set(0, -50)
      slot.glow.alpha = share.bassoon * (0.3 + 0.4 * now)
      slot.glow.scale.set(1.5 + 0.4 * now)
    })

    fires.each(camera, (slot, place) => {
      const now = energy.drums
      slot.container.y = GROUND - 108 + 20 * scatter(place, 31) + 54 * room
      slot.bowl.tint = mixColors(dark, palette.rim, 0.12)
      slot.glow.alpha = share.drums * (0.34 + 0.36 * now)
      slot.glow.scale.set(1.9 + 0.7 * now)
      slot.glow.y = -60
      slot.flame.clear()
      if (share.drums < 0.02) return
      const tall = share.drums * (52 + 78 * now)
      for (const [size, color] of [
        [1, PART_COLORS.drums],
        [0.68, 0xff9a4d],
        [0.38, 0xffe9a0],
      ]) {
        const flicker = (k: number) =>
          7 * Math.sin(beat * 9 + k * 2.1 + place * 1.3)
        slot.flame
          .moveTo(-30 * size, -24)
          .bezierCurveTo(
            -34 * size,
            -24 - tall * 0.5 * size,
            -6 + flicker(1),
            -24 - tall * 0.55 * size,
            flicker(2) * size,
            -24 - tall * size,
          )
          .bezierCurveTo(
            10 + flicker(3),
            -24 - tall * 0.5 * size,
            36 * size,
            -24 - tall * 0.45 * size,
            30 * size,
            -24,
          )
          .fill(color)
      }
    })
  }

  return {
    sky,
    wall,
    ridge,
    air,
    draw(
      camera: number,
      beat: number,
      palette: Palette,
      playing: Playing,
      /** How much room there has to be for the one behind the ridge */
      room: number,
    ) {
      const { share, energy } = playing
      const slow = beat * 0.5

      waves.forEach((wave, i) => {
        wave.clear()
        wave.visible = share.bows > 0.01
        if (!wave.visible) return
        const middle = 150 + i * 74
        const height = (20 + 44 * energy.bows) * (1 + 0.3 * i)
        const edge = (x: number, side: number) =>
          middle +
          height * Math.sin(x * 0.0045 + slow * (1 + 0.2 * i) + i * 2) +
          0.5 * height * Math.sin(x * 0.011 - slow * 1.7 + i) +
          side * (18 + 16 * Math.sin(x * 0.006 + slow + i * 1.3))
        const points: number[] = []
        for (let x = -MARGIN; x <= RIGHT; x += 46) points.push(x, edge(x, -1))
        for (let x = RIGHT; x >= -MARGIN; x -= 46) points.push(x, edge(x, 1))
        wave.poly(points).fill({
          color: mixColors(PART_COLORS.bows, 0x8a6dff, i * 0.4),
          alpha: share.bows * (0.16 + 0.16 * energy.bows),
        })
      })

      beams.forEach((beam, i) => {
        beam.visible = share.horns > 0.01
        const all = BEAMS * BEAMS_APART
        const at = (i + 0.6 * scatter(i, 89)) * BEAMS_APART - camera * 0.2
        beam.x = at - all * Math.floor(at / all) - MARGIN - BEAM_WIDE
        beam.alpha =
          share.horns *
          (0.1 + 0.22 * energy.horns) *
          (0.55 + 0.45 * scatter(i, 88))
      })

      if (isInside) drawInside(camera, beat, palette, playing, room)

      glitter.clear()
      glitter.visible = share.cymbal > 0.01
      if (glitter.visible && isInside) {
        for (let i = 0; i < 40; i += 1) {
          const speed = 70 + 90 * scatter(i, 41)
          const risen = (scatter(i, 42) + (beat * speed) / 700) % 1
          const all = FIELD.width + 2 * MARGIN
          const at = scatter(i, 43) * all - camera * (0.45 + 0.2 * (i % 3))
          const x =
            at -
            all * Math.floor(at / all) -
            MARGIN +
            26 * Math.sin(beat * 0.7 + i * 2.3)
          const y = GROUND - 60 - 470 * risen
          const size =
            (2.5 + 3.5 * scatter(i, 44) + 2.5 * energy.cymbal) *
            clamp(4 * risen) *
            clamp(3 - 3 * risen)
          // They turn over as they go up, and glow whenever they do.
          const turned = beat * 1.3 + i
          const flat = 0.35 + 0.65 * Math.abs(Math.sin(turned * 1.4))
          const [right, down] = [
            Math.cos(turned) * size,
            Math.sin(turned) * size,
          ]
          glitter.poly([
            x + right,
            y + down,
            x - down * flat,
            y + right * flat,
            x - right * 0.8,
            y - down * 0.8,
            x + down * flat,
            y - right * flat,
          ])
        }
        glitter.fill({ color: 0xffb765, alpha: 0.85 * share.cymbal })
      } else if (glitter.visible) {
        for (let i = 0; i < 46; i += 1) {
          const speed = 60 + 70 * scatter(i, 41)
          const fallen = (scatter(i, 42) + (beat * speed) / 700) % 1
          // It melts before it gets to where they run.
          const y = 420 * fallen
          const all = FIELD.width + 2 * MARGIN
          const at = scatter(i, 43) * all - camera * (0.45 + 0.2 * (i % 3))
          const x = at - all * Math.floor(at / all) - MARGIN
          const twinkle = Math.abs(Math.sin(beat * 1.6 + i * 1.7))
          const size =
            mix(1.5, 7, twinkle * (0.45 + 0.55 * energy.cymbal)) *
            clamp(4 - 4 * fallen)
          glitter.poly([
            x,
            y - size * 1.6,
            x + size * 0.35,
            y - size * 0.35,
            x + size * 1.2,
            y,
            x + size * 0.35,
            y + size * 0.35,
            x,
            y + size * 1.6,
            x - size * 0.35,
            y + size * 0.35,
            x - size * 1.2,
            y,
            x - size * 0.35,
            y - size * 0.35,
          ])
        }
        glitter.fill({ color: 0xfff6d8, alpha: 0.75 * share.cymbal })
      }
    },
  }
}
