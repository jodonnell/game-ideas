import { FIELD } from "@/src/sim/field"

/** How far down the floor is. */
export const FLOOR = 640

/** One can jump up through a platform, and stand on it. `y` is its top. */
type Platform = Readonly<{ x: number; y: number; width: number }>

const SIDE = { y: 490, width: 230 }

export const PLATFORMS: readonly [Platform, ...Platform[]] = [
  { x: 150, ...SIDE },
  { x: FIELD.width - 150 - SIDE.width, ...SIDE },
  { x: FIELD.width / 2 - 110, y: 350, width: 220 },
]

/** Keeps something between the walls that reaches this far from its middle. */
export const betweenWalls = (x: number, reach: number) =>
  Math.max(reach, Math.min(FIELD.width - reach, x))
