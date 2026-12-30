import { Container, Graphics } from "pixi.js"
import { clicked, spotFor } from "../sim/building"
import { lineOf } from "../sim/clearing"
import { endDrag } from "../sim/laying"
import { isAllPainted, type Lane, type Thing } from "../sim/factory"
import { CELL, cellAt, centreOf } from "../sim/ground"
import type { State } from "../sim/rules"
import { createMachines } from "./machines"
import { createLabel } from "./words"

/** Whether a line that is let go now would lead into a belt of another line. */
const isJoining = ({ drag, factory }: State): boolean => {
  const last = drag?.path.at(-1)
  if (!drag || !last || last.was?.kind !== "belt") return false
  const isNewLine = drag.path.slice(1).some(({ was }) => was === null)
  const end = endDrag({ things: factory.things, drag })[last.cell]
  return isNewLine && end?.kind === "belt" && end.lanes.length === 1
}

/** The cell where the line that is being laid splits what was there, if it does. */
const splitBy = ({ drag, factory }: State): number | null => {
  const hasFork = (thing: Thing | null) =>
    thing?.kind === "belt"
      ? thing.lanes[0].fork !== null
      : thing !== null && thing.fork !== null
  const split = drag?.path.find(
    ({ cell, was }) => hasFork(factory.things[cell]) && !hasFork(was),
  )
  return split?.cell ?? null
}

/** Marks the cell that the player points at, and shows what a click does there. */
export const createCursor = () => {
  const cursor = new Container()
  const box = new Graphics()
  // Only its corners, so as not to hide what stands there.
  const [far, near] = [CELL * 0.58, CELL * 0.32]
  for (const [x, y] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    box
      .moveTo(x * far, y * near)
      .lineTo(x * far, y * far)
      .lineTo(x * near, y * far)
  }
  box.stroke({ width: 3.5, color: 0xffffff, cap: "round", join: "round" })
  // An arrow round its corner: a click turns what stands there.
  const turn = new Graphics()
    .arc(0, 0, 9, -2.6, 1.6)
    .stroke({ width: 7, color: 0x33343a, cap: "round" })
    .arc(0, 0, 9, -2.6, 1.6)
    .stroke({ width: 3, color: 0xffffff, cap: "round" })
    .poly([1, 3.5, 1, 14.5, -7, 9])
    .fill(0xffffff)
  const ghost = createMachines()
  ghost.machines.alpha = 0.6
  /** Where the hand has just built or removed something, and hasn't moved on. */
  let doneAt: number | null = null
  const join = createLabel(15)
  join.write("Joins this belt")
  const split = createLabel(15)
  split.write("Splits here")
  cursor.addChild(ghost.machines, box, turn, join.label, split.label)
  return {
    cursor,
    /** The line that the player points at, which would go with a click. */
    lineAt({ cursor: place, factory, drag, sweep }: State) {
      const cell = cellAt(place)
      const isIdle = !drag && !sweep && cell !== doneAt
      return isIdle && cell !== null && !isAllPainted(factory)
        ? lineOf(factory.things, cell)
        : new Set<Lane>()
    },
    draw(state: State, time: number) {
      const { cursor: place, factory, drag, sweep } = state
      const cell = cellAt(place)
      if (isAllPainted(factory)) {
        // It only pokes then, and a mouse has a pointer of its own.
        for (const each of cursor.children) each.visible = each === box
        const { pointer } = state
        box.visible = pointer?.x !== place.x || pointer.y !== place.y
        box.position.copyFrom(place)
        return
      }
      box.visible = cell !== null
      if (cell !== null) box.position.copyFrom(centreOf(cell))
      join.label.visible = isJoining(state)
      join.label.position.set(place.x, place.y - CELL * 1.1)
      const splitting = splitBy(state)
      split.label.visible = splitting !== null
      if (splitting !== null) {
        const { x, y } = centreOf(splitting)
        split.label.position.set(x, y - CELL * 0.95)
      }
      if (drag || sweep) doneAt = cell
      else if (cell !== doneAt) doneAt = null
      const isFree = cell !== null && !drag && !sweep && doneAt === null
      const spot = isFree ? spotFor(factory.things, cell) : null
      // It would hide what is there already.
      const isNew = spot !== null && !factory.things[spot]
      const things = isNew
        ? factory.things.map((_, each) =>
            each === spot ? clicked(factory.things, spot) : null,
          )
        : []
      ghost.machines.visible = isNew
      ghost.draw({ ...factory, things }, time, 0, () => false)
      const pointed = spot === null ? null : factory.things[spot]
      turn.visible = pointed !== null && pointed.kind !== "belt"
      if (spot !== null) {
        const { x, y } = centreOf(spot)
        turn.position.set(x + CELL * 0.72, y - CELL * 0.72)
      }
    },
  }
}
