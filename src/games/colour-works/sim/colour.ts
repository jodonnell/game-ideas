/** How much of it is red, yellow and blue paint. Together they are 1. */
export type Colour = Readonly<{ red: number; yellow: number; blue: number }>

export const RED: Colour = { red: 1, yellow: 0, blue: 0 }
export const YELLOW: Colour = { red: 0, yellow: 1, blue: 0 }
export const BLUE: Colour = { red: 0, yellow: 0, blue: 1 }

/** How far each paint's share may be off for two colours to pass as the same. */
const TOLERANCE = 0.08

/** What a colour becomes with one more in it, `share` of the whole. */
export const stirIn = (into: Colour, colour: Colour, share: number): Colour => {
  const mix = (paint: keyof Colour) =>
    into[paint] + (colour[paint] - into[paint]) * share
  return { red: mix("red"), yellow: mix("yellow"), blue: mix("blue") }
}

/** Mixes the same amount of each. */
export const blend = (colours: readonly Colour[]): Colour => {
  const share = (paint: keyof Colour) =>
    colours.reduce((sum, colour) => sum + colour[paint], 0) / colours.length
  return { red: share("red"), yellow: share("yellow"), blue: share("blue") }
}

const isWithin = (off: number) => (a: Colour, b: Colour) =>
  Math.abs(a.red - b.red) < off &&
  Math.abs(a.yellow - b.yellow) < off &&
  Math.abs(a.blue - b.blue) < off

export const isClose = isWithin(TOLERANCE)

/** Whether two are the same but for how a computer counts. */
export const isSame = isWithin(1e-6)

/** How much more of each paint one colour has than another. */
const moreIn = (colour: Colour, other: Colour) => {
  const shares = [
    { paint: RED, share: colour.red - other.red },
    { paint: YELLOW, share: colour.yellow - other.yellow },
    { paint: BLUE, share: colour.blue - other.blue },
  ]
  return { shares, most: Math.max(...shares.map(({ share }) => share)) }
}

/** The paints that would do most to turn a colour into another. */
export const lackOf = (colour: Colour, wanted: Colour): readonly Colour[] => {
  const { shares, most } = moreIn(wanted, colour)
  return shares
    .filter(({ share }) => share > 0 && share > most * 0.6)
    .map(({ paint }) => paint)
}

/** The paints that a colour has too much of, unless more of others is missing. */
export const spareIn = (colour: Colour, wanted: Colour): readonly Colour[] => {
  const [spare, lack] = [moreIn(colour, wanted), moreIn(wanted, colour)]
  // If they are as far off as each other, they only seem to differ.
  return spare.most > lack.most - 1e-6 ? lackOf(wanted, colour) : []
}

/** More than so many parts can't be counted at a glance. */
export const MOST_PARTS = 12
/** How far off the parts of a colour may be, together, to be told as that. */
const ROUGHLY = 0.03

/** How many equal parts of each paint make a colour: as few as tell it well. */
export const partsOf = (colour: Colour): readonly Colour[] => {
  const paints = [
    { paint: RED, share: colour.red },
    { paint: YELLOW, share: colour.yellow },
    { paint: BLUE, share: colour.blue },
  ]
  const tries = Array.from({ length: MOST_PARTS }, (_, i) => {
    const counts = paints.map(({ share }) => Math.round(share * (i + 1)))
    const sum = counts.reduce((all, count) => all + count, 0)
    const off = paints.reduce(
      (all, { share }, at) => all + Math.abs(share - counts[at] / sum),
      0,
    )
    return { counts, off: sum > 0 && sum <= MOST_PARTS ? off : Infinity }
  })
  const best =
    tries.find(({ off }) => off < ROUGHLY) ??
    tries.toSorted((a, b) => a.off - b.off)[0]
  return paints.flatMap(({ paint }, at) =>
    Array.from({ length: best.counts[at] }, () => paint),
  )
}
