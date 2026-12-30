import { Graphics, type Container } from "pixi.js"
import type { View } from "@/src/session/game"
import { playSound } from "@/src/session/sound"
import { FIELD } from "@/src/sim/field"
import { REACH, ROUND_STEPS, type State } from "./sim/rules"

const between = (from: number, to: number, alpha: number) =>
  from + (to - from) * alpha

export const createView = (field: Container): View<State> => {
  const floor = new Graphics()
    .rect(0, 0, FIELD.width, FIELD.height)
    .fill("#1b1b26")
  const time = new Graphics().rect(0, 0, FIELD.width, 8).fill("#f2efe6")
  const dot = new Graphics().circle(0, 0, 10).fill("#ffcf4a")
  const player = new Graphics().circle(0, 0, REACH).fill("#58b7ff")
  field.addChild(floor, time, dot, player)

  return {
    draw(before, now, alpha) {
      time.scale.x = now.stepsLeft / ROUND_STEPS
      dot.position.set(now.dot.x, now.dot.y)
      player.position.set(
        between(before.player.x, now.player.x, alpha),
        between(before.player.y, now.player.y, alpha),
      )
    },
    onStep(before, now) {
      if (now.score > before.score) {
        playSound({ from: 500, to: 900, seconds: 0.12 })
      }
    },
  }
}
