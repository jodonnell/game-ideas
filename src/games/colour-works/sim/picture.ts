import type { Colour } from "./colour"

type Part = Readonly<{
  id: "sky" | "leaves" | "hill" | "trunk" | "walls" | "roof"
  wants: Colour
  /** How many blobs it takes to paint it. */
  amount: number
}>

/** From the easiest to the hardest, which is from the top inlet to the lowest. */
export const PARTS: readonly Part[] = [
  // Blue as it is.
  { id: "sky", wants: { red: 0, yellow: 0, blue: 1 }, amount: 24 },
  // One to one.
  { id: "leaves", wants: { red: 0, yellow: 0.5, blue: 0.5 }, amount: 20 },
  // Two yellow to one blue, or green with as much yellow again.
  { id: "hill", wants: { red: 0, yellow: 0.7, blue: 0.3 }, amount: 20 },
  // One of each.
  {
    id: "trunk",
    wants: { red: 1 / 3, yellow: 1 / 3, blue: 1 / 3 },
    amount: 16,
  },
  // Amber: orange, with more yellow mixed in again.
  { id: "walls", wants: { red: 0.2, yellow: 0.8, blue: 0 }, amount: 20 },
  // Brick: brown with as much red again, or green with twice as much red.
  { id: "roof", wants: { red: 0.7, yellow: 0.15, blue: 0.15 }, amount: 20 },
]
