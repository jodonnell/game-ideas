/** How much of it is red, yellow and blue paint. Together they are 1. */
export type Colour = Readonly<{ red: number; yellow: number; blue: number }>

export const RED: Colour = { red: 1, yellow: 0, blue: 0 }
export const YELLOW: Colour = { red: 0, yellow: 1, blue: 0 }
export const BLUE: Colour = { red: 0, yellow: 0, blue: 1 }

/** How far each paint's share may be off for two colours to pass as the same. */
const TOLERANCE = 0.1

/** Mixes the same amount of each. */
export const blend = (colours: readonly Colour[]): Colour => {
  const share = (paint: keyof Colour) =>
    colours.reduce((sum, colour) => sum + colour[paint], 0) / colours.length
  return { red: share("red"), yellow: share("yellow"), blue: share("blue") }
}

export const isClose = (a: Colour, b: Colour): boolean =>
  Math.abs(a.red - b.red) < TOLERANCE &&
  Math.abs(a.yellow - b.yellow) < TOLERANCE &&
  Math.abs(a.blue - b.blue) < TOLERANCE
