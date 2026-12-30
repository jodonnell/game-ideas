import { defineGame } from "@/src/session/game"
import { begin, outcome, step } from "./sim/rules"
import { createView } from "./view"

export default defineGame({
  title: "Random Encounter",
  pitch: "Random battles, won by fighting instead of picking from a menu.",
  controls:
    "A D: walk · W: jump · Space: light · Shift: heavy · E: throw · Hold away: block",
  begin,
  step,
  outcome,
  createView,
})
