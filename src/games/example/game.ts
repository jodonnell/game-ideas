import { defineGame } from "@/src/session/game"
import { begin, outcome, step } from "./sim/rules"
import { createView } from "./view"

export default defineGame({
  title: "Example",
  pitch: "Catch dots until the time is up. A pattern to copy, not an idea.",
  controls: "WASD, arrows or left stick: move",
  begin,
  step,
  outcome,
  createView,
})
