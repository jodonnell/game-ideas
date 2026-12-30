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
    swirl: 0.006,
    panes: ["#0b2a7a", "#0d4fa8", "#0a7f96", "#2b1f7d"],
    paint: ["#1fb6d6", "#4a6bff"],
  },
  {
    folds: 4,
    tiling: "scales",
    size: 1.3,
    flow: { inward: 0.8, along: 0 },
    swirl: 0,
    panes: ["#066049", "#0e9465", "#0a7690", "#0d3f66"],
    paint: ["#27d694", "#1c9fc4"],
  },
  {
    folds: 6,
    tiling: "shards",
    size: 1.7,
    flow: { inward: 1.2, along: 0.4 },
    swirl: 0.014,
    panes: ["#4d0f7a", "#8c1a94", "#38189a", "#6a0f5c"],
    paint: ["#d43ad6", "#6a4bff"],
  },
  {
    folds: 8,
    tiling: "rhombs",
    size: 1,
    flow: { inward: 1.4, along: 0 },
    swirl: 0,
    panes: ["#1d2740", "#5d728c", "#32425f", "#8398b0"],
    paint: ["#8fb0cc", "#4f79c9"],
  },
  {
    folds: 6,
    tiling: "petals",
    size: 1.4,
    flow: { inward: 1, along: 0.3 },
    swirl: -0.012,
    panes: ["#2c5c10", "#0b6b52", "#17402f", "#4f7a12"],
    paint: ["#7bd62f", "#19c79a"],
  },
  {
    folds: 12,
    tiling: "triangles",
    size: 1.4,
    flow: { inward: 1.6, along: 0.5 },
    swirl: 0.02,
    panes: ["#a0186e", "#1b3fae", "#5a1290", "#0d7f9e"],
    paint: ["#ee4fb5", "#33a8ff"],
  },
]
