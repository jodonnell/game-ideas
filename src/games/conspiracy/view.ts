import { Graphics, type Container } from "pixi.js"
import type { View } from "@/src/session/game"
import { FIELD } from "@/src/sim/field"
import type { State } from "./sim/rules"

export const createView = (field: Container): View<State> => {
  field.addChild(
    new Graphics().rect(0, 0, FIELD.width, FIELD.height).fill("#1b1b26"),
  )
  return { draw() {} }
}
