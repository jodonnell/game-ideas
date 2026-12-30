import { Graphics, type Container } from "pixi.js"
import type { View } from "@/src/session/game"
import { FIELD } from "@/src/sim/field"
import { FLOOR, PLATFORMS } from "./sim/arena"
import { PLAYER } from "./sim/player"
import type { State } from "./sim/rules"

const between = (from: number, to: number, alpha: number) =>
  from + (to - from) * alpha

const drawArena = () => {
  const arena = new Graphics()
    .rect(0, 0, FIELD.width, FIELD.height)
    .fill("#1d2233")
    .rect(0, FLOOR, FIELD.width, FIELD.height - FLOOR)
    .fill("#3a4360")
  for (const { x, y, width } of PLATFORMS) {
    arena.rect(x, y, width, 14).fill("#6b7899")
  }
  return arena
}

export const createView = (field: Container): View<State> => {
  const player = new Graphics()
    .roundRect(
      -PLAYER.width / 2,
      -PLAYER.height,
      PLAYER.width,
      PLAYER.height,
      8,
    )
    .fill("#4fd8e8")
    .rect(8, -34, 20, 8)
    .fill("#f2efe6")
  field.addChild(drawArena(), player)

  return {
    draw(before, now, alpha) {
      player.position.set(
        between(before.player.x, now.player.x, alpha),
        between(before.player.y, now.player.y, alpha),
      )
      player.scale.x = now.player.facing
    },
  }
}
