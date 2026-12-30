import { defineGame } from "@/src/session/game"
import { begin, step } from "./sim/rules"
import { createView } from "./view"

export default defineGame({
  title: "Kaleido",
  pitch: "Dodge as every one of your reflections at once.",
  controls: "A D, arrows or left stick: go round · Space or click: once more",
  begin,
  step,
  outcome: () => null,
  createView,
})
