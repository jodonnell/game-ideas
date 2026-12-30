import type { GameInput, Vector } from "@/src/sim/input"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import {
  beginDrag,
  clear,
  click,
  dragTo,
  endDrag,
  restore,
  type Drag,
} from "./building"
import { EMPTY, flow, isAllPainted, type Factory } from "./factory"
import {
  cellAt,
  cellNear,
  CELLS,
  centreOf,
  inletOf,
  isLand,
  lakeBeside,
  rowOf,
} from "./ground"

/** A key that is held moves the cursor again after this, and then ever again. */
const FIRST_REPEAT = Math.round(0.22 * STEPS_PER_SECOND)
const NEXT_REPEAT = Math.round(0.06 * STEPS_PER_SECOND)
/** How far out of its cell a line's end is pulled before it follows. */
const PULL = 0.2
const MOST_UNDONE = 50

type Push = Readonly<{ x: number; y: number; steps: number }>

export type State = Readonly<{
  factory: Factory
  /** What the player points at, whichever device they do it with. */
  cursor: Vector
  /** Where the mouse was last, to see whether it moves. */
  pointer: Vector | null
  /** The way that the cursor is pushed without a mouse, and for how long. */
  push: Push
  drag: Drag | null
  /** Where the cursor was if it is removing things. */
  sweep: Vector | null
  /** What stood there before each thing the player did, to undo it. */
  past: readonly Factory["things"][]
  /** Whether what they are doing now is among it already. */
  isKept: boolean
  /** How long it took so far, until the picture is painted. */
  steps: number
}>

const NO_PUSH: Push = { x: 0, y: 0, steps: 0 }

/** The best place to begin: beside a lake, and in the row of the first inlet. */
const FIRST_SHORE = Array.from({ length: CELLS }, (_, cell) => cell).findLast(
  (cell) =>
    isLand(cell) && lakeBeside(cell) && rowOf(cell) === rowOf(inletOf(0)),
)

export const begin = (_seed: number): State => ({
  factory: EMPTY,
  cursor: centreOf(FIRST_SHORE ?? 0),
  pointer: null,
  push: NO_PUSH,
  drag: null,
  sweep: null,
  past: [],
  isKept: false,
  steps: 0,
})

/** Moves the cursor from cell to cell, or to where the mouse has moved. */
const point = (state: State, { pointer, move }: GameInput): State => {
  const { cursor, push } = state
  const hasMoved =
    pointer !== null &&
    (pointer.x !== state.pointer?.x || pointer.y !== state.pointer.y)
  if (hasMoved) return { ...state, cursor: pointer, pointer, push: NO_PUSH }

  const x = Math.abs(move.x) > 0.5 ? Math.sign(move.x) : 0
  const y = Math.abs(move.y) > 0.5 ? Math.sign(move.y) : 0
  if (x === 0 && y === 0) return { ...state, push: NO_PUSH }
  const steps = x === push.x && y === push.y ? push.steps + 1 : 0
  const isDue =
    steps === 0 ||
    (steps >= FIRST_REPEAT && (steps - FIRST_REPEAT) % NEXT_REPEAT === 0)
  const here = centreOf(cellNear(cursor))
  const size = 2 * centreOf(0).x
  const there = cellNear({ x: here.x + x * size, y: here.y + y * size })
  return {
    ...state,
    cursor: isDue ? centreOf(there) : cursor,
    push: { x, y, steps },
  }
}

/** The cell that a line is pulled to. It takes a pull to leave its row or column. */
const pulledTo = (drag: Drag, cursor: Vector): number => {
  const end = centreOf(drag.path[drag.path.length - 1].cell)
  const reach = centreOf(0).x * (1 + 2 * PULL)
  const pull = (from: number, to: number) =>
    Math.abs(to - from) < reach ? from : to
  return cellNear({ x: pull(end.x, cursor.x), y: pull(end.y, cursor.y) })
}

const lay = (state: State, { primary }: GameInput): State => {
  const cell = cellAt(state.cursor)
  let { drag } = state
  let { things } = state.factory
  if (primary.isPressed && cell !== null) drag = beginDrag(cell)
  if (!drag) return state

  const laid = dragTo({ things, drag }, pulledTo(drag, state.cursor))
  things = laid.things
  drag = laid.drag
  if (!primary.isDown) {
    things = drag.hasMoved ? endDrag(laid) : click(things, drag.path[0].cell)
    drag = null
  }
  return { ...state, drag, factory: { ...state.factory, things } }
}

const sweep = (state: State, { secondary }: GameInput): State => {
  const { cursor, drag } = state
  if (drag || !(secondary.isDown || secondary.isPressed)) {
    return { ...state, sweep: null }
  }
  const from = secondary.isPressed ? cursor : (state.sweep ?? cursor)
  const far = Math.hypot(cursor.x - from.x, cursor.y - from.y)
  const stops = Math.ceil(far / (centreOf(0).x / 2))
  let { things } = state.factory
  for (let stop = 0; stop <= stops; stop += 1) {
    const share = stops === 0 ? 1 : stop / stops
    const cell = cellAt({
      x: from.x + (cursor.x - from.x) * share,
      y: from.y + (cursor.y - from.y) * share,
    })
    if (cell !== null) things = clear(things, cell)
  }
  return { ...state, sweep: cursor, factory: { ...state.factory, things } }
}

/** Remembers how it was before the first change that a hand makes. */
const keep = (before: State, state: State): State => {
  const { things } = before.factory
  const hasChanged = state.factory.things !== things
  const past =
    hasChanged && !before.isKept
      ? [...before.past, things].slice(-MOST_UNDONE)
      : before.past
  const isBusy = state.drag !== null || state.sweep !== null
  return { ...state, past, isKept: isBusy && (before.isKept || hasChanged) }
}

const undo = (state: State, { use }: GameInput): State => {
  const before = state.past.at(-1)
  if (!use.isPressed || !before || state.drag || state.sweep) return state
  const things = restore(state.factory.things, before)
  return {
    ...state,
    past: state.past.slice(0, -1),
    factory: { ...state.factory, things },
  }
}

export const step = (state: State, input: GameInput): State => {
  const pointed = undo(point(state, input), input)
  const built = keep(pointed, sweep(lay(pointed, input), input))
  const isOver = isAllPainted(built.factory)
  return {
    ...built,
    factory: flow(built.factory),
    steps: isOver ? built.steps : built.steps + 1,
  }
}

export const outcome = ({ factory, steps }: State): string | null => {
  if (!isAllPainted(factory)) return null
  const seconds = Math.floor(steps / STEPS_PER_SECOND)
  const rest = `${seconds % 60}`.padStart(2, "0")
  return `Painted in ${Math.floor(seconds / 60)}:${rest}`
}
