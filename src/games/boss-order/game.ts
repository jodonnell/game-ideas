import { defineGame } from "@/src/session/game"
import { begin, outcome, step } from "./sim/rules"
import { createView } from "./view"

export default defineGame({
  title: "Boss Order",
  pitch:
    "One fight against a millstone that rolls, leaps and brings down the roof.",
  controls:
    "A D, arrows or stick: run · Space or pad A: jump, hold for higher · Shift, E, right mouse or pad X: hold to shoot · Down: drop off a platform",
  begin,
  step,
  outcome,
  createView,
})
