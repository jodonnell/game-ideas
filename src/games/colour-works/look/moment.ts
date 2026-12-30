/** When something is drawn. */
export type Moment = Readonly<{
  /** Steps since the game began, with the share of the next one. */
  time: number
  seconds: number
  /** How much of `time` went by since the last drawing. */
  elapsed: number
  /** For each part, how many steps ago it was finished, or null. */
  ages: readonly (number | null)[]
  /** The colour that each part is painted with. */
  paints: readonly number[]
  /** How many steps ago the last of them was finished, or null. */
  sinceEnd: number | null
}>

/** Goes a share of the way to a goal in each step, on any screen. */
export const ease = (
  from: number,
  to: number,
  share: number,
  { elapsed }: Pick<Moment, "elapsed">,
): number => to + (from - to) * (1 - share) ** elapsed

/** How much of the land sleeps still, from 1 down to 0. */
export const asleepAt = ({ ages }: Moment): number =>
  ages.filter((age) => age === null).length / ages.length
