import type { Tiling, Wonder } from "./shaders"

/** The glass of one stage: how it is folded, cut, coloured, and how it flows. */
export type Look = Readonly<{
  /** How many mirrors the glass is folded in. */
  folds: number
  tiling: Tiling
  /** How large the panes are. */
  size: number
  /** How fast they are drawn into the middle, and along the folds. */
  flow: Readonly<{ inward: number; along: number }>
  /** How far its lines sway, and how often on their way into the middle. */
  bend: Readonly<{ far: number; often: number }>
  /** What it does besides. */
  wonder: Wonder
  /** How finely a lit pane ripples. */
  ripples: number
  /** How the trails turn on their way into the middle. */
  swirl: number
  /**
   * Four colours of panes, all of them dark and none of them warm: warm and bright
   * is danger, white is a self.
   */
  panes: readonly [string, string, string, string]
  /** The colour that is painted on it by what moves. */
  paint: readonly [string, string]
}>

const LOOKS: readonly Look[] = [
  {
    folds: 6,
    tiling: "triangles",
    size: 1.2,
    flow: { inward: 1, along: 0.15 },
    bend: { far: 0.1, often: 2.5 },
    wonder: "none",
    ripples: 9,
    swirl: 0.006,
    panes: ["#0b2a7a", "#0d4fa8", "#0a7f96", "#2b1f7d"],
    paint: ["#b04cff", "#2fc4ff"],
  },
  {
    folds: 8,
    tiling: "rhombs",
    size: 1,
    flow: { inward: 1, along: 0 },
    bend: { far: 0.09, often: 5 },
    wonder: "none",
    ripples: 9,
    swirl: 0,
    panes: ["#1c3cb8", "#5a2ed0", "#0a86a0", "#8a2cc4"],
    paint: ["#22d8a8", "#9a5cff"],
  },
  {
    folds: 6,
    tiling: "shards",
    size: 1.35,
    flow: { inward: 1.2, along: 0.4 },
    bend: { far: 0.1, often: 4 },
    wonder: "falls",
    ripples: 10,
    swirl: 0.014,
    panes: ["#4d0f7a", "#8c1a94", "#38189a", "#6a0f5c"],
    paint: ["#2fbfff", "#f04bd8"],
  },
  {
    folds: 4,
    tiling: "scales",
    size: 1.3,
    flow: { inward: 0.8, along: 0 },
    bend: { far: 0.12, often: 3 },
    wonder: "breathes",
    ripples: 2.5,
    swirl: 0,
    panes: ["#087a5a", "#10a873", "#0b86a3", "#104f80"],
    paint: ["#9a6cff", "#48d8ff"],
  },
  {
    folds: 6,
    tiling: "petals",
    size: 1.05,
    flow: { inward: -1, along: 0 },
    bend: { far: 0.16, often: 2.5 },
    wonder: "meshes",
    ripples: 8,
    swirl: -0.012,
    panes: ["#1c2a94", "#401f9e", "#0f4c98", "#661f94"],
    paint: ["#f04bc0", "#4a9cff"],
  },
  {
    folds: 12,
    tiling: "triangles",
    size: 0.8,
    flow: { inward: 1, along: 0.4 },
    bend: { far: 0.06, often: 6 },
    wonder: "turns",
    ripples: 8,
    swirl: 0.02,
    panes: ["#a0186e", "#1b3fae", "#5a1290", "#0d7f9e"],
    paint: ["#ff5ac8", "#3ad0ff"],
  },
]

/** Behind the last glass there is only light. The stages there take turns. */
const LIGHTS: readonly Look[] = [
  { folds: 6, paint: ["#4a6cff", "#d04bff"] as const, swirl: 0.02 },
  { folds: 10, paint: ["#18c8b0", "#5a5cff"] as const, swirl: -0.03 },
  { folds: 4, paint: ["#c04bff", "#28a8ff"] as const, swirl: 0.045 },
].map((own) => ({
  tiling: "triangles",
  size: 1,
  flow: { inward: 1.3, along: 0 },
  bend: { far: 0, often: 0 },
  wonder: "ends",
  ripples: 0,
  panes: ["#05081c", "#05081c", "#05081c", "#05081c"],
  ...own,
}))

export const lookAt = (stage: number): Look =>
  LOOKS[stage] ?? LIGHTS[(stage - LOOKS.length) % LIGHTS.length]
