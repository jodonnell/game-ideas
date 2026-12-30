import type { Tiling } from "./shaders"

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

export const LOOKS: readonly Look[] = [
  {
    folds: 5,
    tiling: "triangles",
    size: 1.2,
    flow: { inward: 1, along: 0.15 },
    bend: { far: 0.1, often: 2.5 },
    ripples: 9,
    swirl: 0.006,
    panes: ["#0b2a7a", "#0d4fa8", "#0a7f96", "#2b1f7d"],
    paint: ["#b04cff", "#2fc4ff"],
  },
  {
    folds: 4,
    tiling: "scales",
    size: 1.3,
    flow: { inward: 0.8, along: 0 },
    bend: { far: 0.12, often: 3 },
    ripples: 7,
    swirl: 0,
    panes: ["#087a5a", "#10a873", "#0b86a3", "#104f80"],
    paint: ["#5a6cff", "#3aeac0"],
  },
  {
    folds: 6,
    tiling: "shards",
    size: 1.7,
    flow: { inward: 1.2, along: 0.4 },
    bend: { far: 0.1, often: 4 },
    ripples: 10,
    swirl: 0.014,
    panes: ["#4d0f7a", "#8c1a94", "#38189a", "#6a0f5c"],
    paint: ["#2fbfff", "#f04bd8"],
  },
  {
    folds: 8,
    tiling: "rhombs",
    size: 1,
    flow: { inward: 1.4, along: 0 },
    bend: { far: 0.09, often: 5 },
    ripples: 9,
    swirl: 0,
    panes: ["#141c33", "#44587a", "#26344f", "#6a80a0"],
    paint: ["#3f78ff", "#8f9fff"],
  },
  {
    folds: 6,
    tiling: "petals",
    size: 1.4,
    flow: { inward: 1, along: 0.3 },
    bend: { far: 0.16, often: 2.5 },
    ripples: 8,
    swirl: -0.012,
    panes: ["#2c5c10", "#0b6b52", "#17402f", "#4f7a12"],
    paint: ["#86e03a", "#20bfe6"],
  },
  {
    folds: 12,
    tiling: "triangles",
    size: 1.4,
    flow: { inward: 1.6, along: 0.5 },
    bend: { far: 0.06, often: 6 },
    ripples: 8,
    swirl: 0.02,
    panes: ["#a0186e", "#1b3fae", "#5a1290", "#0d7f9e"],
    paint: ["#ff5ac8", "#3ad0ff"],
  },
]
