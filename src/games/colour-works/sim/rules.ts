import type { GameInput, Vector } from "@/src/sim/input"
import { FIELD } from "@/src/sim/field"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { click, isSameFactory, restore } from "./building"
import { beginDrag, dragTo, endDrag, joinOf } from "./laying"
import type { Drag } from "./turning"
import { clear, clearLine } from "./clearing"
import { EMPTY, flow, isAllPainted, type Factory, type Things } from "./factory"
import type { Colour } from "./colour"
import {
  CELL,
  cellAt,
  cellNear,
  CELLS,
  columnOf,
  centreOf,
  inletOf,
  isInlet,
  isLand,
  lakeBeside,
  rowOf,
  type Side,
} from "./ground"

/** A key that is held moves the cursor again after this, and then ever again. */
const FIRST_REPEAT = Math.round(0.22 * STEPS_PER_SECOND)
const NEXT_REPEAT = Math.round(0.06 * STEPS_PER_SECOND)
/** How far out of its cell a line's end is pulled before it follows. */
const PULL = 0.2
/** How far a hand may tremble in a click. */
const TREMBLE = 0.3
const MOST_UNDONE = 50
/** How far the cursor is pushed in a step, once there are no cells any more. */
const GLIDE = 7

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
  /** Where the button that builds went down last. */
  pressedAt: Vector
  /** Where the cursor was if it is removing things, and if it left its cell. */
  sweep: Readonly<{ cursor: Vector; hasMoved: boolean }> | null
  /** What stood there before each thing the player did, to undo it. */
  past: readonly Things[]
  /** Whether what they are doing now is among it already. */
  isKept: boolean
  /** How long it took so far, until the picture is painted. */
  steps: number
  /** What the mixers held when most of them worked at once: fewer is cleverer. */
  mixers: readonly Colour[]
  /** How often the painted world was poked, last where the cursor is. */
  pokes: number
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
  pressedAt: centreOf(FIRST_SHORE ?? 0),
  sweep: null,
  past: [],
  isKept: false,
  steps: 0,
  mixers: [],
  pokes: 0,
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
  const there = cellNear({ x: here.x + x * CELL, y: here.y + y * CELL })
  return {
    ...state,
    cursor: isDue ? centreOf(there) : cursor,
    push: { x, y, steps },
  }
}

/** The cell that a line is pulled to. It takes a pull to leave its row or column. */
const pulledTo = (drag: Drag, cursor: Vector): number => {
  const end = centreOf(drag.path[drag.path.length - 1].cell)
  const reach = CELL * (0.5 + PULL)
  const pull = (from: number, to: number) =>
    Math.abs(to - from) < reach ? from : to
  return cellNear({ x: pull(end.x, cursor.x), y: pull(end.y, cursor.y) })
}

const lay = (state: State, { primary }: GameInput): State => {
  const { cursor } = state
  const cell = cellAt(cursor)
  const isBegun = primary.isPressed && cell !== null
  const drag = isBegun ? beginDrag(cell) : state.drag
  const pressedAt = isBegun ? cursor : state.pressedAt
  if (!drag) return state

  const { things } = state.factory
  const begun = { things, drag }
  // A line from an inlet begins right before it, and is still to be pulled out.
  const start = cellNear(pressedAt)
  const isInInlet =
    !drag.hasMoved && isInlet(start) && cellNear(cursor) === start
  const laid = isInInlet ? begun : dragTo(begun, pulledTo(drag, cursor))
  if (primary.isDown) {
    const factory = { ...state.factory, things: laid.things }
    return { ...state, pressedAt, drag: laid.drag, factory }
  }
  const far = Math.hypot(cursor.x - pressedAt.x, cursor.y - pressedAt.y)
  // A short line is still one, even if it was never pulled out of its cell.
  const isClick = isInInlet || (!laid.drag.hasMoved && far < CELL * TREMBLE)
  const done = isClick ? laid : dragTo(laid, cellNear(cursor))
  const built = isClick ? click(things, start) : endDrag(done)
  return {
    ...state,
    pressedAt,
    drag: null,
    factory: { ...state.factory, things: built },
  }
}

/** The way from one cell to another, or the one that is nearest to it. */
const wayBetween = (from: number, to: number): Side => {
  const right = columnOf(to) - columnOf(from)
  const down = rowOf(to) - rowOf(from)
  if (Math.abs(right) > Math.abs(down)) return right > 0 ? "right" : "left"
  return down > 0 ? "down" : "up"
}

/** Clears all cells that the cursor went over, or the line it was pressed on. */
const sweep = (state: State, { secondary }: GameInput): State => {
  const { cursor, drag } = state
  let { things } = state.factory
  const here = cellNear(cursor)
  const from = secondary.isPressed ? { cursor, hasMoved: false } : state.sweep
  if (drag || !from) return { ...state, sweep: null }

  let { hasMoved } = from
  const far = Math.hypot(cursor.x - from.cursor.x, cursor.y - from.cursor.y)
  const stops = Math.ceil(far / (CELL / 4))
  let last = cellNear(from.cursor)
  let wasOver = cellAt(from.cursor) !== null
  for (let stop = 1; stop <= stops; stop += 1) {
    const share = stop / stops
    const place = {
      x: from.cursor.x + (cursor.x - from.cursor.x) * share,
      y: from.cursor.y + (cursor.y - from.cursor.y) * share,
    }
    const cell = cellNear(place)
    const isOver = cellAt(place) !== null
    if (cell === last && isOver === wasOver) continue
    const way = wayBetween(last, cell)
    if (!hasMoved && wasOver) things = clear(things, last, way)
    if (isOver) things = clear(things, cell, way)
    hasMoved = true
    last = cell
    wasOver = isOver
  }
  if (!secondary.isDown && !hasMoved && cellAt(cursor) !== null) {
    things = clearLine(things, here)
  }
  return {
    ...state,
    sweep: secondary.isDown ? { cursor, hasMoved } : null,
    factory: { ...state.factory, things },
  }
}

/** Remembers how it was before a hand changes anything, if that stays changed. */
const keep = (before: State, state: State): State => {
  const { things } = before.factory
  const hasChanged = state.factory.things !== things
  const isNew = hasChanged && !before.isKept
  const past = isNew
    ? [...before.past, things].slice(-MOST_UNDONE)
    : before.past
  const isKept = before.isKept || hasChanged
  if (state.drag || state.sweep) return { ...state, past, isKept }
  const last = past.at(-1)
  const isBack = isKept && last && isSameFactory(last, state.factory.things)
  return { ...state, past: isBack ? past.slice(0, -1) : past, isKept: false }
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

/** Once all is painted, a hand builds nothing any more, but can poke at it. */
const poke = (state: State, { pointer, move, primary }: GameInput): State => {
  const { x, y } = state.cursor
  const within = (place: number, end: number) =>
    Math.max(0, Math.min(end, place))
  const pushed = {
    x: within(x + move.x * GLIDE, FIELD.width),
    y: within(y + move.y * GLIDE, FIELD.height),
  }
  const isStill =
    pointer?.x === state.pointer?.x && pointer?.y === state.pointer?.y
  return {
    ...state,
    factory: flow(state.factory),
    cursor: pointer && !isStill ? pointer : pushed,
    pointer,
    drag: null,
    sweep: null,
    pokes: state.pokes + (primary.isPressed ? 1 : 0),
  }
}

export const step = (state: State, input: GameInput): State => {
  if (isAllPainted(state.factory)) return poke(state, input)
  const pointed = undo(point(state, input), input)
  const built = keep(pointed, sweep(lay(pointed, input), input))
  const mixes = built.factory.things.flatMap((thing) =>
    thing?.kind === "mixer" && thing.colour ? [thing.colour] : [],
  )
  return {
    ...built,
    factory: flow(built.factory, built.drag && joinOf(built.drag)),
    mixers: mixes.length >= built.mixers.length ? mixes : built.mixers,
    steps: built.steps + 1,
  }
}

export const outcome = ({ factory, steps }: State): string | null => {
  if (!isAllPainted(factory)) return null
  const seconds = Math.floor(steps / STEPS_PER_SECOND)
  const rest = `${seconds % 60}`.padStart(2, "0")
  return `Painted in ${Math.floor(seconds / 60)}:${rest}`
}
