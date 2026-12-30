import { defineGame } from "@/src/session/game"
import { begin, outcome, step } from "./sim/rules"
import { createView } from "./view"

export default defineGame({
  title: "Colour Works",
  pitch: "Pump, carry and mix paint until a grey picture has its colours.",
  controls:
    "Drag: lay belts · Click: mixer · Right click: remove a line · Right drag: erase · E: undo · Keys: WASD, Space for belts and mixers, Shift to remove",
  begin,
  step,
  outcome,
  createView,
})
