import { defineGame } from "@/src/session/game"
import { begin, outcome, step } from "./sim/rules"
import { createView } from "./view"

export default defineGame({
  title: "Boss Order",
  pitch:
    "One fight against a millstone that rolls, leaps and brings down the roof.",
  controls:
    "A D, arrows or left stick: run · Space or A: jump, hold for higher",
  begin,
  step,
  outcome,
  createView,
})
