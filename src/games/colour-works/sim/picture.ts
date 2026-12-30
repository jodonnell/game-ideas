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
  // Pink: purple, with as much red mixed in again.
  { id: "walls", wants: { red: 0.75, yellow: 0, blue: 0.25 }, amount: 20 },
  // Terracotta: orange with brown, or brown with red and yellow at once.
  { id: "roof", wants: { red: 0.42, yellow: 0.42, blue: 0.16 }, amount: 20 },
]
