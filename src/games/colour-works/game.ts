import { defineGame } from "@/src/session/game"
import { begin, outcome, step } from "./sim/rules"
import { createView } from "./view"

export default defineGame({
  title: "Colour Works",
  pitch: "Pump, carry and mix paint until a grey picture has its colours.",
  controls:
    "Drag (or WASD and Space): belts · Click: mixer, pump at a lake, or turn · Right click (or Shift): remove",
  begin,
  step,
  outcome,
  createView,
})
