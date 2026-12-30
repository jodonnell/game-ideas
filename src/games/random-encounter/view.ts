import { Graphics, type Container } from "pixi.js"
import type { View } from "@/src/session/game"
import { FIELD } from "@/src/sim/field"
import type { State } from "./sim/rules"

/** Where the feet are, down from the top. */
const FLOOR = 560

const between = (from: number, to: number, alpha: number) =>
  from + (to - from) * alpha

export const createView = (field: Container): View<State> => {
  const room = new Graphics()
    .rect(0, 0, FIELD.width, FIELD.height)
    .fill("#1b1b26")
    .rect(0, FLOOR, FIELD.width, FIELD.height - FLOOR)
    .fill("#2c2a38")
  const player = new Graphics().rect(-25, -100, 50, 100).fill("#58b7ff")
  field.addChild(room, player)

  return {
    draw(before, now, alpha) {
      player.position.set(
        between(before.player.x, now.player.x, alpha),
        FLOOR - between(before.player.height, now.player.height, alpha),
      )
    },
  }
}
