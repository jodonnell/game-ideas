import { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { createText, createWords } from "./words"

/** How long it takes to fade */
const GONE = 8

/** A box as such games have it, for a menu and for all that is said. */
export const drawBox = (
  g: Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
) =>
  g
    .roundRect(x, y, width, height, 12)
    .fill({ color: "#1c2a63", alpha: 0.94 })
    .stroke({ width: 5, color: "#f4f1ff" })

/** One place where all is said, away from the fighters, their arcs and numbers. */
export const createMessage = (parent: Container) => {
  const box = new Container()
  box.position.set(FIELD.width / 2, 126)
  box.visible = false
  parent.addChild(box)
  const frame = new Graphics()
  box.addChild(frame)
  const words = createWords(box)
  const text = createText(34, "#ffffff")
  text.style.align = "center"
  words.addChild(text)
  let said: string | null = null
  let age = 0

  return {
    step(next: string | null) {
      // Text that is drawn before its font is there would keep another one.
      if (!words.visible) return
      age = next === said ? age + 1 : 0
      said = next
      if (next === null || text.text === next) return
      text.text = next
      const [width, height] = [text.width + 60, text.height + 22]
      drawBox(frame.clear(), -width / 2, -height / 2, width, height)
    },
    draw(alpha: number) {
      const at = age + alpha
      // It slams onto the screen, and fades.
      const slam = said === null ? 0 : Math.max(0, 1 - at / 7)
      box.scale.set(1 + slam * slam * 0.8)
      box.alpha = said === null ? Math.max(0, 1 - at / GONE) : 1 - slam
      box.visible = text.text !== "" && box.alpha > 0
    },
  }
}
