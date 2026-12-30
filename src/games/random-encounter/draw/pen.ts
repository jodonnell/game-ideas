import type { Graphics } from "pixi.js"

type Point = readonly [x: number, y: number]

const INK = "#15121f"
const LINE = 5

/**
 * Draws one figure's parts, each with a dark line around it. Here y grows upwards,
 * from the feet. All is drawn in one colour while `flash` is set.
 */
export const createPen = (
  g: Graphics,
  flash: string | null,
  /** The colour of the line around each part */
  edge = INK,
) => {
  const ink = flash ?? edge
  const paint = (color: string) => flash ?? color
  const trace = (points: readonly Point[]) => {
    points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, -y) : g.lineTo(x, -y)))
  }
  const line = (points: readonly Point[], width: number, color: string) => {
    trace(points)
    g.stroke({ width, color, cap: "round", join: "round" })
  }
  return {
    /** A round bar through the points, such as an arm. */
    bar(width: number, color: string, ...points: Point[]) {
      line(points, width + LINE * 2, ink)
      line(points, width, paint(color))
    },
    ball(x: number, y: number, radius: number, color: string) {
      g.circle(x, -y, radius + LINE).fill(ink)
      g.circle(x, -y, radius).fill(paint(color))
    },
    shape(color: string, ...points: Point[]) {
      trace(points)
      g.closePath()
      g.stroke({ width: LINE * 2, color: ink, join: "round" })
      trace(points)
      g.closePath()
      g.fill(paint(color))
    },
    /** Without a line around it, for eyes and shine. */
    dot(x: number, y: number, radius: number, color: string) {
      g.circle(x, -y, radius).fill(paint(color))
    },
    mark(width: number, color: string, ...points: Point[]) {
      line(points, width, paint(color))
    },
  }
}

export type Pen = ReturnType<typeof createPen>
