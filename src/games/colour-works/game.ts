import { defineGame } from "@/src/session/game"
import { begin, outcome, step } from "./sim/rules"
import { createView } from "./view"

export default defineGame({
  title: "Colour Works",
  pitch: "Pump, carry and mix paint until a grey picture has its colours.",
  controls:
    "Drag: belts · Click: mixer, pump or turn · Right click: remove · E: undo · Or WASD, Space and Shift",
  begin,
  step,
  outcome,
  createView,
})
