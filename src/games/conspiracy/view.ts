import { Graphics, type Container } from "pixi.js"
import type { View } from "@/src/session/game"
import { FIELD } from "@/src/sim/field"
import type { State } from "./sim/rules"
import { createPerformer } from "./sound/performer"

export const createView = (field: Container): View<State> => {
  field.addChild(
    new Graphics().rect(0, 0, FIELD.width, FIELD.height).fill("#1b1b26"),
  )
  const performer = createPerformer()
  field.once("destroyed", performer.stop)
  return {
    onStep: (_, now) => performer.onStep(now),
    draw(_, now, alpha) {
      performer.onFrame(now.steps + alpha)
    },
  }
}
