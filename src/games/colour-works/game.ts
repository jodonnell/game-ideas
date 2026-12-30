import { defineGame } from "@/src/session/game"
import { begin, outcome, step } from "./sim/rules"
import { createView } from "./view"

export default defineGame({
  title: "Colour Works",
  pitch: "Pump, carry and mix paint until a grey picture has its colours.",
  controls:
    "Drag: belts · Click: mixer · Right click: remove · E: undo · Keys: WASD, Space: build, Shift: remove",
  begin,
  step,
  outcome,
  staysOpen: true,
  createView,
})
