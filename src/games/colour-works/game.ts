import { defineGame } from "@/src/session/game"
import { begin, outcome, step } from "./sim/rules"
import { createView } from "./view"

export default defineGame({
  title: "Colour Works",
  pitch: "Pump, carry and mix paint until a grey picture has its colours.",
  controls: "WASD, arrows or left stick: move",
  begin,
  step,
  outcome,
  createView,
})
