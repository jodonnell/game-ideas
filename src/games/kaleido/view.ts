import { Container, Graphics } from "pixi.js"
import type { View } from "@/src/session/game"
import { FIELD } from "@/src/sim/field"
import { ORBIT, TURN } from "./sim/circle"
import type { State } from "./sim/rules"

const FULL_TURN = 2 * Math.PI

/** The way from one place to another, the short way round. */
const between = (from: number, to: number, alpha: number) => {
  const way = ((to - from + TURN * 1.5) % TURN) - TURN / 2
  return from + way * alpha
}

export const createView = (field: Container): View<State> => {
  const middle = new Container()
  middle.position.set(FIELD.width / 2, FIELD.height / 2)
  const orbit = new Graphics()
    .circle(0, 0, ORBIT)
    .stroke({ width: 2, color: "#5b6b86" })
  const player = new Graphics()
    .poly([0, -ORBIT - 15, 8, -ORBIT, 0, -ORBIT + 12, -8, -ORBIT])
    .fill("#ffffff")
  middle.addChild(orbit, player)
  field.addChild(middle)

  return {
    draw(before, now, alpha) {
      player.rotation =
        (between(before.place, now.place, alpha) / TURN) * FULL_TURN
    },
  }
}
