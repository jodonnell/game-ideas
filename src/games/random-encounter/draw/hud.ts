import { Graphics, type Container } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { BODIES } from "../sim/fighter"
import { LAST_FIGHT } from "../sim/fights"
import type { State } from "../sim/rules"
import { createText, createWords } from "./words"

const BAR = { x: 32, y: 30, width: 380, height: 22 }

export const createHud = (parent: Container) => {
  const bars = new Graphics()
  parent.addChild(bars)
  const words = createWords(parent)
  const again = createText(40, "#ffcf5c")
  again.position.set(FIELD.width / 2, 298)
  words.addChild(again)

  /** The bar goes down at once, and what was lost follows after. It fills up slowly. */
  let trailing: number = BODIES.player.health

  return {
    step({ player, stop }: State) {
      if (stop > 0) return
      const { health } = player
      trailing =
        trailing > health
          ? Math.max(health, trailing - 0.7)
          : Math.min(health, trailing + 0.7)
    },
    draw({ player, fight, decided }: State) {
      const isLost = player.health === 0
      const isWon = decided > 0 && !isLost
      again.text = isLost ? "Try again? Press R" : "Again? Press R"
      const { x, y, width, height } = BAR
      const full = BODIES.player.health
      const color = player.health > 30 ? "#ff7a3d" : "#ff3b4e"
      // It would be lost in the picture of the last blow.
      bars.visible = decided !== 1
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
          .fill(
            i < fight || (i === fight && isWon)
              ? "#ffcf5c"
              : i === fight
                ? "#ff7a3d"
                : "#3b3350",
          )
      }

      const isOver = isLost || (isWon && fight === LAST_FIGHT)
      again.visible = isOver && decided > 60
      if (isOver && decided > 40) {
        bars
          .rect(0, 204, FIELD.width, 126)
          .fill({ color: "#0b0b10", alpha: 0.6 })
      }
      again.scale.set(1 + Math.sin(decided * 0.12) * 0.05)
    },
  }
}
