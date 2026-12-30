export const between = (from: number, to: number, alpha: number) =>
  from + (to - from) * alpha

/** From 0 to 1, slow at both ends. */
export const smooth = (progress: number) => {
  const p = Math.max(0, Math.min(1, progress))
  return p * p * (3 - 2 * p)
}

/** A number that goes part of the way to where it should be in each step. */
export const createSpring = (value: number) => {
  let before = value
  let now = value
  return {
    goTo(goal: number, part: number) {
      before = now
      now += (goal - now) * part
    },
    /** Is there at once, and goes back from there. */
    set(to: number) {
      before = to
      now = to
    },
    at: (alpha: number) => between(before, now, alpha),
  }
}
