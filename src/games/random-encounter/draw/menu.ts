import { Container, Graphics } from "pixi.js"
import type { State } from "../sim/rules"
import { drawBox } from "./message"
import { SOUNDS } from "./sounds"
import { createText, createWords } from "./words"

const CHOICES = ["Fight", "Magic", "Item", "Run"]
/** What the hand goes over in each fight, one after the other */
const LOOKS = [
  [0, 1, 0],
  [2, 3, 0],
  [3, 3, 0],
]
const OPENS = 14
const MOVES = 7
/** Nobody waits for longer than this for the first blow. */
const PATIENCE = 200
const FALLS = 36
const LINE = 38

/** The menu that such a game begins a battle with, until the first blow. */
export const createMenu = (parent: Container) => {
  const menu = new Container()
  menu.visible = false
  parent.addChild(menu)
  const frame = new Graphics()
  const hand = new Graphics()
    .poly([0, -10, 18, 0, 0, 10])
    .fill("#ffcf5c")
    .stroke({ width: 4, color: "#15121f", join: "round" })
  menu.addChild(drawBox(frame, -85, -88, 170, 176), hand)
  const words = createWords(menu)
  CHOICES.forEach((choice, i) => {
    const text = createText(26, i === 0 ? "#ffffff" : "#aab4e6")
    text.anchor.set(0, 0.5)
    text.position.set(-34, (i - 1.5) * LINE)
    text.text = choice
    words.addChild(text)
  })

  /** Where the hand is as a fight has gone on for so long. */
  const lookAt = (fight: number, since: number): number => {
    const i = Math.floor((since - OPENS) / MOVES)
    return LOOKS[fight][Math.max(0, Math.min(LOOKS[fight].length - 1, i))]
  }

  /** In which step of this fight it was knocked away. */
  let broken = Infinity

  return {
    step({ fight, player, decided }: State, since: number) {
      if (since === 0) broken = Infinity
      if (broken < Infinity) return
      if (since > OPENS && lookAt(fight, since) !== lookAt(fight, since - 1)) {
        SOUNDS.choose()
      }
      const isStruck = player.act !== "free" && player.act !== "guard"
      if (!isStruck && decided === 0 && since < PATIENCE) return
      broken = since
      SOUNDS.breakMenu()
    },
    draw(fight: number, since: number) {
      menu.visible = words.visible && since > 0 && since < broken + FALLS
      if (!menu.visible) return
      const open = Math.min(1, since / OPENS)
      const fall = Math.max(0, since - broken)
      // Knocked away, over the edge of the screen
      menu.position.set(
        118 - (1 - open) * 260 - fall * 5,
        190 - fall * 9 + fall * fall * 0.75,
      )
      menu.rotation = -fall * 0.045
      hand.position.set(-64, (lookAt(fight, since) - 1.5) * LINE)
    },
  }
}
