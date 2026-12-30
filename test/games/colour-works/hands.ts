import type { Factory } from "@/src/games/colour-works/sim/factory"
import { cellAt, centreOf } from "@/src/games/colour-works/sim/ground"
import { step, type State } from "@/src/games/colour-works/sim/rules"
import {
  NO_INPUT,
  type Button,
  type GameInput,
  type Vector,
} from "@/src/sim/input"

/** Plays by hand, as a mouse would. */

const UP: Button = { isDown: false, isPressed: false, isReleased: false }
export const PRESS: Button = { ...UP, isDown: true, isPressed: true }
export const HOLD: Button = { ...UP, isDown: true }
export const LET_GO: Button = { ...UP, isReleased: true }

export const play = (state: State, ...inputs: readonly Partial<GameInput>[]) =>
  inputs.reduce<State>(
    (now, input) => step(now, { ...NO_INPUT, ...input }),
    state,
  )

export const click = (state: State, cell: number) =>
  play(
    state,
    { pointer: centreOf(cell), primary: PRESS },
    { pointer: centreOf(cell), primary: LET_GO },
  )

export const dragOver = (state: State, places: readonly Vector[]) =>
  play(
    state,
    { pointer: places[0], primary: PRESS },
    ...places.slice(1).map((pointer) => ({ pointer, primary: HOLD })),
    { pointer: places.at(-1)!, primary: LET_GO },
  )

/** Drags from the middle of one cell to the next, jumping between them. */
export const drag = (state: State, ...cells: readonly number[]) =>
  dragOver(state, cells.map(centreOf))

/** Clicks with the other button. */
export const remove = (state: State, cell: number) =>
  play(
    state,
    { pointer: centreOf(cell), secondary: PRESS },
    { pointer: centreOf(cell), secondary: LET_GO },
  )

export const at = (column: number, row: number) => {
  const cell = cellAt({
    x: (column + 0.5) * CELL_SIZE,
    y: (row + 0.5) * CELL_SIZE,
  })
  if (cell === null) throw new RangeError(`No cell at ${column}, ${row}`)
  return cell
}
const CELL_SIZE = 2 * centreOf(0).x

/** All the paint on the belts of a cell. */
export const blobsAt = ({ things }: Factory, cell: number) => {
  const thing = things[cell]
  return thing?.kind === "belt" ? thing.lanes.flatMap(({ blobs }) => blobs) : []
}
