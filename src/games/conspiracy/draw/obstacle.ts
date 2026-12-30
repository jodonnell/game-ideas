import type { Container } from "pixi.js"
import type { State } from "../sim/rules"
import { beatAt } from "../sim/tempo"
import type { paletteAt } from "./palette"

type Moment = Readonly<{
  beat: number
  camera: number
  palette: ReturnType<typeof paletteAt>
  state: State
}>

/** Something that comes at the player, as it is drawn. */
export type Obstacle = Readonly<{
  container: Container
  draw: (moment: Moment) => void
}>

export const DARK = 0x0c0710
/** How thick the outline is of whatever can hurt. */
export const OUTLINE = 6

/** The beat at which a cue was answered, or null if it wasn't. */
export const answeredAt = ({ dodges }: State, index: number): number | null => {
  const dodge = dodges[index]
  return dodge && !dodge.isHit ? beatAt(dodge.at) : null
}

/** The beat at which it hit the runner, or null if it didn't. */
export const hitAt = ({ dodges }: State, index: number): number | null => {
  const dodge = dodges[index]
  return dodge?.isHit ? beatAt(dodge.at) : null
}

/** They look at each other for a while, before they look at the runner. */
export const isWithFriends = (beat: number, until: number) =>
  beat < until && beat % 4 < 2.5
