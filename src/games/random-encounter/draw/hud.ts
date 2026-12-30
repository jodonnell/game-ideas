import { Container, Graphics, Text } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { BODIES } from "../sim/fighter"
import { LAST_FIGHT } from "../sim/fights"
import type { State } from "../sim/rules"

const FONT = "Open Sans"
const BAR = { x: 32, y: 30, width: 380, height: 22 }

/** What each fight's newcomer asks for, in a few words */
const HINTS = [
  "Slime: a red mark can't be stopped, so hold away to block, or jump",
  "Knight: his shield stops blows, so throw him",
  "Mage: keep somebody between you and his shots",
]
const HINT_STEPS = 230

const text = (size: number, color: string) => {
  const words = new Text({
    text: "",
    style: {
      fontFamily: FONT,
      fontSize: size,
      fontWeight: "bold",
      fill: color,
      stroke: { color: "#15121f", width: 6, join: "round" },
    },
  })
  words.anchor.set(0.5)
  return words
}

export const createHud = (parent: Container) => {
  // Text that is drawn before its font is there would keep another one.
  const words = new Container()
  words.visible = false
  void document.fonts.load(`bold 20px "${FONT}"`).then(() => {
    words.visible = true
  })
  const bars = new Graphics()
  const title = text(64, "#fff3d6")
  title.position.set(FIELD.width / 2, 170)
  const hint = text(24, "#ffe08a")
  hint.position.set(FIELD.width / 2, 226)
  words.addChild(title, hint)
  parent.addChild(bars, words)

  /** The bar goes down at once, and what was lost follows after. It fills up slowly. */
  let trailing: number = BODIES.player.health
  let since = 0

  return {
    step({ player, stop }: State, isNew: boolean) {
      since = isNew ? 0 : since + 1
      if (stop > 0) return
      const { health } = player
      trailing =
        trailing > health
          ? Math.max(health, trailing - 0.7)
          : Math.min(health, trailing + 0.7)
    },
    draw({ player, fight, decided }: State) {
      if (words.visible) {
        title.text = `Fight ${fight + 1}`
        hint.text = HINTS[fight]
      }
      const { x, y, width, height } = BAR
      const full = BODIES.player.health
      const color = player.health > 30 ? "#ff7a3d" : "#ff3b4e"
      bars
        .clear()
        .roundRect(x - 5, y - 5, width + 10, height + 10, 9)
        .fill("#15121f")
        .roundRect(x, y, width, height, 5)
        .fill("#3b3350")
        .rect(x, y, (width * trailing) / full, height)
        .fill("#fff3d6")
        .rect(x, y, (width * Math.min(player.health, trailing)) / full, height)
        .fill(color)
      for (let i = 0; i <= LAST_FIGHT; i += 1) {
        const at = FIELD.width - 40 - (LAST_FIGHT - i) * 34
        bars.circle(at, y + height / 2, 13).fill("#15121f")
        bars
          .circle(at, y + height / 2, 8)
          .fill(i < fight ? "#ffcf5c" : i === fight ? "#ff7a3d" : "#3b3350")
      }

      const shown = since < 70 ? 1 : Math.max(0, 1 - (since - 70) / 14)
      const slam = Math.max(0, 1 - since / 9)
      title.scale.set(1 + slam * slam * 2.5)
      title.alpha = shown * (1 - slam)
      hint.alpha =
        since < 16 || decided > 0
          ? 0
          : Math.max(0, Math.min(1, (HINT_STEPS - since) / 20))
    },
  }
}
