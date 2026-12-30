import type { Graphics } from "pixi.js"

type Point = readonly [x: number, y: number]

const INK = "#15121f"
const LINE = 5

/**
 * Draws one figure's parts, each with a dark line around it. Here y grows upwards,
 * from the feet. All is drawn in one colour while `flash` is set.
 */
export type Pen = Readonly<{
  /** A round bar through the points, such as an arm. */
  bar: (points: readonly Point[], width: number, color: string) => void
  ball: (x: number, y: number, radius: number, color: string) => void
  oval: (
    x: number,
    y: number,
    across: number,
    up: number,
    color: string,
  ) => void
  shape: (points: readonly Point[], color: string) => void
  /** Without a line around it, for eyes and shine. */
  dot: (x: number, y: number, radius: number, color: string) => void
  mark: (points: readonly Point[], width: number, color: string) => void
}>

export const createPen = (g: Graphics, flash: string | null): Pen => {
  const ink = flash ?? INK
  const paint = (color: string) => flash ?? color
  const trace = (points: readonly Point[]) => {
    points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, -y) : g.lineTo(x, -y)))
  }
  const line = (points: readonly Point[], width: number, color: string) => {
    trace(points)
    g.stroke({ width, color, cap: "round", join: "round" })
  }
  return {
    bar(points, width, color) {
      line(points, width + LINE * 2, ink)
      line(points, width, paint(color))
    },
    ball(x, y, radius, color) {
      g.circle(x, -y, radius + LINE).fill(ink)
      g.circle(x, -y, radius).fill(paint(color))
    },
    oval(x, y, across, up, color) {
      g.ellipse(x, -y, across + LINE, up + LINE).fill(ink)
      g.ellipse(x, -y, across, up).fill(paint(color))
    },
    shape(points, color) {
      trace(points)
      g.closePath()
      g.stroke({ width: LINE * 2, color: ink, join: "round" })
      trace(points)
      g.closePath()
      g.fill(paint(color))
    },
    dot: (x, y, radius, color) =>
      void g.circle(x, -y, radius).fill(paint(color)),
    mark: (points, width, color) => line(points, width, paint(color)),
  }
}
