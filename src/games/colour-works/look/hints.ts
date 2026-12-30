import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import type { Factory, Things } from "../sim/factory"
import { CELL, COLUMNS } from "../sim/ground"
import type { State } from "../sim/rules"
import { hintFor, nudgeFor, place, type Hint, type Line } from "./advice"
import { ease, type Moment } from "./moment"
import { createPool } from "./pool"
import { createLabel } from "./words"

/** Nothing is built and nothing painted for so long before it is said. */
const QUIET_SECONDS = 12
/** How long a beginner may think before being told what to do. */
const STUCK_SECONDS = 7

/** Rows for the words, the nearest to what they are about first. */
const ROWS_FOR_WORDS = [3, 5.5, 9, 11, 14.5]
const ROWS_ANYWHERE = [15, 14, 13, 11, 10, 8, 7, 5, 3, 2, 0]
/** Where words hide nothing that was built, and no line or place to click. */
const placeForWords = (things: Things, hint: Hint): Vector => {
  const columns = [8, 9, 10, 11, 12, 13, 14, 15, 16]
  const [left, right] = [place(8, 0).x, place(16, 0).x]
  const isCrossed = (top: number, bottom: number) =>
    [...hint.lines, ...(hint.click ? [[hint.click, hint.click]] : [])].some(
      (line) =>
        line.slice(1).some((end, i) => {
          const [xs, ys] = [
            [line[i].x, end.x],
            [line[i].y, end.y],
          ]
          return (
            Math.max(...xs) > left &&
            Math.min(...xs) < right &&
            Math.max(...ys) > top &&
            Math.min(...ys) < bottom
          )
        }),
    )
  const isClear = (row: number) => {
    const { y } = place(0, row)
    return (
      !isCrossed(y - CELL * 1.2, y + CELL * 1.2) &&
      [Math.floor(row), Math.ceil(row)].every((each) =>
        columns.every((column) => !things[each * COLUMNS + column]),
      )
    )
  }
  const hiddenBy = (row: number) =>
    columns.filter((column) => things[row * COLUMNS + column]).length
  // Where all is built up, it goes where it hides the least.
  const least = ROWS_ANYWHERE.toSorted((a, b) => hiddenBy(a) - hiddenBy(b))[0]
  return place(12, ROWS_FOR_WORDS.find(isClear) ?? least)
}

const DASH = 16
/** Places all along a line, evenly. */
const dashesOf = (line: Line): readonly Vector[] =>
  line.slice(1).flatMap((end, i) => {
    const start = line[i]
    const far = Math.hypot(end.x - start.x, end.y - start.y)
    return Array.from({ length: Math.floor(far / DASH) }, (_, dash) => ({
      x: start.x + ((end.x - start.x) * dash * DASH) / far,
      y: start.y + ((end.y - start.y) * dash * DASH) / far,
    }))
  })

/** Whoever has painted it all knows how to begin. */
let isBeginner = true

/** Shows on the ground what to do first, one thing after another. */
export const createHints = () => {
  const hints = new Container()
  const dotLayer = new Container()
  const dots = createPool(dotLayer, () =>
    new Graphics().circle(0, 0, 4).fill(0xffffff),
  )
  const ring = new Graphics()
    .circle(0, 0, 24)
    .stroke({ width: 4, color: 0xffffff })
  const { label, write } = createLabel(19)
  hints.addChild(dotLayer, ring, label)
  hints.alpha = 0
  let shown: Hint | null = null
  let last: Factory | null = null
  let quietSince = 0
  let pointer: State["pointer"] = null
  /** Whether they play without a mouse. */
  let hasKeys = false
  /** For how long nothing has been built or painted. */
  const quietFor = (factory: Factory, { seconds }: Moment) => {
    const isSame =
      last?.things.every(
        (thing, cell) => thing?.kind === factory.things[cell]?.kind,
      ) &&
      last.parts.every((part, i) => part.filled === factory.parts[i].filled)
    if (!isSame) quietSince = seconds
    last = factory
    return seconds - quietSince
  }

  return {
    hints,
    draw(state: State, moment: Moment) {
      const { push } = state
      if (push.x !== 0 || push.y !== 0) hasKeys = true
      if (state.pointer !== pointer) hasKeys = false
      pointer = state.pointer
      const quiet = quietFor(state.factory, moment)
      if (moment.sinceEnd !== null) isBeginner = false
      const hint =
        (isBeginner && hintFor(state, hasKeys, quiet > STUCK_SECONDS)) ||
        (quiet > QUIET_SECONDS ? nudgeFor(state) : null)
      const isSame = hint?.words === shown?.words
      hints.alpha = ease(hints.alpha, hint && isSame ? 1 : 0, 0.12, moment)
      // The last one goes before the next one comes.
      if (isSame) shown = hint
      else if (hints.alpha < 0.03) {
        shown = hint
        if (hint) {
          write(hint.words)
          label.position.copyFrom(placeForWords(state.factory.things, hint))
        }
      }
      hints.visible = shown !== null
      if (!shown) return

      const { lines, click } = shown
      ring.visible = click !== undefined
      if (click) {
        ring.position.copyFrom(click)
        ring.scale.set(1 + Math.sin(moment.seconds * 5) * 0.1)
      }
      for (const line of lines) {
        dashesOf(line).forEach((dash, i) => {
          // A wave runs along the line, the way it is to be laid.
          const wave = (moment.seconds * 1.2 + 9 - (i % 24) / 24) % 1
          const dot = dots.next()
          dot.position.copyFrom(dash)
          dot.scale.set(0.6 + 0.8 * Math.max(0, 1 - wave * 4))
        })
      }
      dots.finish()
    },
  }
}
