import { Buffer, BufferUsage, Geometry, GlProgram, Mesh, Shader } from "pixi.js"
import type { Texture } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { pointAt, type Point } from "./polar"
import { PIECES_FRAGMENT, PIECES_VERTEX } from "./shaders"

/** The picture breaks along rings and rays. The last ring is beyond the corners. */
const RINGS = [0, 90, 190, 310, 460, 780]
const RAYS = 16
/** From here on out, pieces fly past the eye. Further in they fall into the middle. */
const OUTWARDS = 250
/** How far away the eye is, in units of the field. */
const EYE = 900
/** For this part of the time the pieces are only apart, before they go. */
const HELD = 0.16

type Piece = Readonly<{
  middle: Point
  corners: readonly Point[]
  /** What it turns about, and how far. */
  axis: number
  spin: number
  /** How fast it goes. */
  pace: number
}>

/** By chance, but the same each time: from 0 to 1. */
const chance = (seed: number) => {
  const all = Math.sin(seed * 127.1) * 43758.5
  return all - Math.floor(all)
}

/** A corner of the pieces. They meet there, so it is in the same place for all. */
const cornerAt = (ring: number, ray: number, tilt: number) => {
  const around = ray % RAYS
  const isEven = around % (RAYS / 4) === 0
  // The mirrors stay straight, as they are what breaks.
  const stray = isEven ? 0 : (chance(ring * 31 + around) - 0.5) * 0.95
  const angle = tilt + ((around + stray) / RAYS) * 2 * Math.PI
  const reach = 0.76 + 0.48 * chance(ring * 17 + around + 5)
  return pointAt(angle, RINGS[ring] * (ring === RINGS.length - 1 ? 1.1 : reach))
}

const piecesAlong = (tilt: number): readonly Piece[] =>
  RINGS.slice(1).flatMap((_, ring) =>
    Array.from({ length: RAYS }, (__, ray) => {
      const corners = [
        cornerAt(ring, ray, tilt),
        cornerAt(ring, ray + 1, tilt),
        cornerAt(ring + 1, ray + 1, tilt),
        cornerAt(ring + 1, ray, tilt),
      ]
      const seed = ring * RAYS + ray
      return {
        corners,
        middle: {
          x: corners.reduce((sum, { x }) => sum + x, 0) / 4,
          y: corners.reduce((sum, { y }) => sum + y, 0) / 4,
        },
        axis: chance(seed + 0.3) * 2 * Math.PI,
        spin: (chance(seed + 0.6) > 0.5 ? 1 : -1) * (1.2 + chance(seed) * 2),
        pace: 0.75 + 0.5 * chance(seed + 0.9),
      }
    }),
  )

const COUNT = (RINGS.length - 1) * RAYS

/** A picture that breaks into pieces, which show what it was. */
export const createPieces = (picture: Texture) => {
  const buffer = (data: Float32Array) =>
    new Buffer({ data, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST })
  const positions = buffer(new Float32Array(COUNT * 8))
  const uvs = buffer(new Float32Array(COUNT * 8))
  const lights = buffer(new Float32Array(COUNT * 4))
  const sides = buffer(
    new Float32Array(
      Array.from({ length: COUNT }, () => [0, 0, 1, 0, 1, 1, 0, 1]).flat(),
    ),
  )
  const geometry = new Geometry({
    attributes: {
      aPosition: { buffer: positions, format: "float32x2" },
      aUV: { buffer: uvs, format: "float32x2" },
      aSide: { buffer: sides, format: "float32x2" },
      aLight: { buffer: lights, format: "float32" },
    },
    indexBuffer: new Uint32Array(
      Array.from({ length: COUNT }, (_, i) =>
        [0, 1, 2, 0, 2, 3].map((corner) => i * 4 + corner),
      ).flat(),
    ),
  })
  const shader = new Shader({
    glProgram: GlProgram.from({
      vertex: PIECES_VERTEX,
      fragment: PIECES_FRAGMENT,
    }),
    resources: { uPicture: picture.source },
  })
  const element = new Mesh({ geometry, shader })
  let pieces: readonly Piece[] = []

  return {
    element,
    /** Breaks it, with the mirrors at an angle and across it. */
    breakAlong(tilt: number) {
      pieces = piecesAlong(tilt)
      pieces.forEach(({ corners }, i) => {
        corners.forEach(({ x, y }, j) => {
          uvs.data[(i * 4 + j) * 2] = 0.5 + x / FIELD.width
          uvs.data[(i * 4 + j) * 2 + 1] = 0.5 + y / FIELD.height
        })
      })
      uvs.update()
    },
    /** Moves the pieces to where they are after a part of the time, from 0 to 1. */
    show(part: number) {
      const apart = Math.min(1, part / HELD)
      const gone = Math.max(0, (part - HELD) / (1 - HELD))
      pieces.forEach(({ corners, middle, axis, spin, pace }, i) => {
        const far = Math.hypot(middle.x, middle.y)
        const isOut = far > OUTWARDS
        const moved = gone ** 1.6 * pace
        const turned = spin * moved + 0.05 * spin * apart
        const [cos, sin] = [Math.cos(axis), Math.sin(axis)]
        // Towards the eye, or away from it, into the depth of the middle
        const near = isOut ? 700 * moved : -5200 * moved
        const out = isOut ? 1 + 0.5 * moved : 1 - 0.55 * moved
        const light = isOut ? 1 : Math.max(0, 1 - 1.1 * moved)
        corners.forEach((corner, j) => {
          const size = 1 - 0.035 * apart
          const [x, y] = [
            (corner.x - middle.x) * size,
            (corner.y - middle.y) * size,
          ]
          // Turned about an axis that lies in the picture
          const along = x * cos + y * sin
          const across = -x * sin + y * cos
          const flat = across * Math.cos(turned)
          const lifted = near + across * Math.sin(turned)
          const nearer = EYE / Math.max(60, EYE - lifted)
          const at = i * 4 + j
          positions.data[at * 2] =
            FIELD.width / 2 +
            (middle.x * out + along * cos - flat * sin) * nearer
          positions.data[at * 2 + 1] =
            FIELD.height / 2 +
            (middle.y * out + along * sin + flat * cos) * nearer
          lights.data[at] = light * (0.35 + 0.65 * Math.abs(Math.cos(turned)))
        })
      })
      positions.update()
      lights.update()
    },
  }
}
