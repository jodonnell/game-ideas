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
  { id: "sky", wants: { red: 0, yellow: 0, blue: 1 }, amount: 40 },
  // One to one.
  { id: "leaves", wants: { red: 0, yellow: 1 / 2, blue: 1 / 2 }, amount: 30 },
  // Two yellow to one blue.
  { id: "hill", wants: { red: 0, yellow: 2 / 3, blue: 1 / 3 }, amount: 30 },
  // One of each.
  {
    id: "trunk",
    wants: { red: 1 / 3, yellow: 1 / 3, blue: 1 / 3 },
    amount: 20,
  },
  // Amber: orange, with more yellow mixed in again.
  { id: "walls", wants: { red: 1 / 5, yellow: 4 / 5, blue: 0 }, amount: 30 },
  // Brick: brown with as much red, or green with twice as much red.
  {
    id: "roof",
    wants: { red: 2 / 3, yellow: 1 / 6, blue: 1 / 6 },
    amount: 30,
  },
]
