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

/** One place where all is said, in one line or two, away from the fighters, their arcs and numbers. */
export const createMessage = (parent: Container) => {
  const box = new Container()
  box.position.set(FIELD.width / 2, 104)
  box.visible = false
  parent.addChild(box)
  const frame = new Graphics()
  box.addChild(frame)
  const words = createWords(box)
  const first = createText(34, "#ffffff")
  const second = createText(28, "#ffcf5c")
  words.addChild(first, second)
  let said: string | null = null
  let age = 0

  return {
    /** The second line is in gold. */
    step(next: string | null) {
      // Text that is drawn before its font is there would keep another one.
      if (!words.visible) return
      age = next === said ? age + 1 : 0
      said = next
      if (next === null || age > 0) return
      const [above, below = ""] = next.split("\n")
      first.text = above
      second.text = below
      const high = below ? 88 : 52
      first.y = below ? -18 : 0
      second.y = 20
      const width = Math.max(first.width, second.width) + 60
      drawBox(frame.clear(), -width / 2, -high / 2, width, high)
    },
    draw(alpha: number) {
      const at = age + alpha
      // It slams onto the screen, and fades.
      const slam = said === null ? 0 : Math.max(0, 1 - at / 7)
      box.scale.set(1 + slam * slam * 0.8)
      box.alpha = said === null ? Math.max(0, 1 - at / GONE) : 1 - slam
      box.visible = first.text !== "" && box.alpha > 0
    },
  }
}
