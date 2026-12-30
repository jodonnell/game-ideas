import { defineGame } from "@/src/session/game"
import { begin, step } from "./sim/rules"
import { createView } from "./view"

/** The boss comes in with more to-do the first time. */
let hasMet = false

export default defineGame({
  title: "Boss Order",
  pitch:
    "One fight against a millstone. Dodge what it is about to do, or dare to hit its open eye.",
  controls:
    "A D, arrows or stick: run · Space or pad A: jump, hold for higher · Shift, E, right mouse or pad X: hold to shoot · Down: drop off a platform",
  begin(seed) {
    const state = begin(seed, !hasMet)
    hasMet = true
    return state
  },
  step,
  // The view writes it, where it covers nothing.
  outcome: () => null,
  createView,
})
