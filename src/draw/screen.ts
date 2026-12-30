import { Application, Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import { fitField } from "./field"

/** What games are drawn on. It stays, while they come and go. */
export type Screen = Readonly<{
  /** Clears what was there, and gives an empty field to draw on. */
  newField: () => Container
  /** Where in the field a point of the window is. */
  toField: (inWindow: Vector) => Vector
  /** Calls back before each drawing. */
  onDraw: (callback: () => void) => void
}>

export const createScreen = async (): Promise<Screen> => {
  const app = new Application()
  await app.init({
    background: "#0b0b10",
    resizeTo: window,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio,
  })
  document.body.appendChild(app.canvas)

  const frame = new Container()
  const edge = new Graphics()
    .rect(0, 0, FIELD.width, FIELD.height)
    .fill("white")
  frame.addChild(edge)
  frame.mask = edge
  app.stage.addChild(frame)

  const fit = () => {
    const { scale, x, y } = fitField(app.screen.width, app.screen.height)
    frame.scale.set(scale)
    frame.position.set(x, y)
  }
  app.renderer.on("resize", fit)
  fit()

  let field: Container | null = null
  return {
    newField() {
      field?.destroy({ children: true })
      field = new Container()
      frame.addChild(field)
      return field
    },
    toField({ x, y }) {
      const {
        scale,
        x: left,
        y: top,
      } = fitField(app.screen.width, app.screen.height)
      return { x: (x - left) / scale, y: (y - top) / scale }
    },
    onDraw: (callback) => void app.ticker.add(callback),
  }
}
