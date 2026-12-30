import { defineGame } from "@/src/session/game"
import { begin, outcome, step } from "./sim/rules"
import { createView } from "./view"

export default defineGame({
  title: "Conspiracy",
  pitch: "You took a spoon from the mountain. The mountain has noticed.",
  controls:
    "Up or Space: jump · Down or Shift: slide · Right or E: strike · Gamepad: A, B, X",
  begin,
  step,
  outcome,
  createView,
})
