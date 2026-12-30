import { Container, Graphics } from "pixi.js"
import type { View } from "@/src/session/game"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { createBelts } from "./look/belts"
import { createGround } from "./look/ground"
import { createHints } from "./look/hints"
import { createInlets } from "./look/inlets"
import { createMachines } from "./look/machines"
import { createButterflies } from "./look/butterflies"
import type { Moment } from "./look/moment"
import { paintOf } from "./look/paint"
import { createPanorama, frameLeft } from "./look/panorama"
import { createPicture, middleOf } from "./look/picture"
import { createSparks } from "./look/sparks"
import { createLabel } from "./look/words"
import { createSounds } from "./look/sounds"
import { clicked, endDrag, spotFor } from "./sim/building"
import { BLUE, RED, YELLOW } from "./sim/colour"
import { CELL, cellAt, centreOf, inletOf } from "./sim/ground"
import { isAllPainted, isPainted, reached, type Thing } from "./sim/factory"
import { PARTS } from "./sim/picture"
import type { State } from "./sim/rules"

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
      : thing?.kind === "mixer" && thing.fork !== null
  const split = drag?.path.find(
    ({ cell, was }) => hasFork(factory.things[cell]) && !hasFork(was),
  )
  return split?.cell ?? null
}

/** Marks the cell that the player points at, and shows what a click does there. */
const createCursor = () => {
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
    draw(state: State, time: number) {
      const { cursor: place, factory, drag, sweep } = state
      const cell = cellAt(place)
      cursor.visible = !isAllPainted(factory)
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

export const createView = (field: Container): View<State> => {
  const ground = createGround([BLUE, YELLOW, RED])
  const belts = createBelts()
  const machines = createMachines()
  const butterflies = createButterflies()
  const panorama = createPanorama()
  const picture = createPicture()
  const inlets = createInlets()
  const hints = createHints()
  const cursor = createCursor()
  const sparks = createSparks()
  const playSounds = createSounds()
  field.addChild(
    ground.ground,
    belts.belts,
    machines.machines,
    panorama.panorama,
    butterflies.butterflies,
    picture.picture,
    inlets.inlets,
    hints.hints,
    sparks.sparks,
    cursor.cursor,
  )
  /** When each part was finished, in steps, or null. */
  const finished: (number | null)[] = PARTS.map(() => null)
  /** Counted on when the picture is painted, too, as the lakes don't stop. */
  let steps = 0
  let drawnAt = 0

  return {
    draw(_before, now, alpha) {
      const time = steps - 1 + alpha
      const ages = finished.map((step) => step && Math.max(0, time - step))
      const shown = ages.filter((age) => age !== null)
      const moment: Moment = {
        time,
        seconds: time / STEPS_PER_SECOND,
        elapsed: Math.max(0, time - drawnAt),
        ages,
        paints: now.factory.parts.map((part) => paintOf(part.paint)),
        sinceEnd: shown.length === ages.length ? Math.min(...shown) : null,
      }
      drawnAt = time
      ground.draw(now.factory.things, moment)
      belts.draw(
        now.factory,
        reached(now.factory.things),
        moment.sinceEnd !== null,
        time,
        alpha,
      )
      const pointed = cellAt(now.cursor)
      machines.draw(
        now.factory,
        time,
        alpha,
        (cell) => now.drag !== null || cell === pointed,
      )
      panorama.draw(moment)
      butterflies.draw(moment)
      picture.draw(now.factory, moment)
      sparks.draw(time)
      inlets.draw(now.factory, moment)
      inlets.inlets.alpha = frameLeft(moment)
      hints.draw(now, moment)
      cursor.draw(now, time)
    },
    onStep(before, now) {
      steps += 1
      playSounds(before, now)
      before.factory.things.forEach((thing, cell) => {
        const isGone = thing !== null && now.factory.things[cell] === null
        if (isGone) sparks.puff(centreOf(cell), steps)
      })
      const colourOf = (part: number) => paintOf(now.factory.parts[part].paint)
      const splash = (part: number, count: number) =>
        sparks.splash(middleOf(PARTS[part].id), colourOf(part), count, steps)
      PARTS.forEach((_, part) => {
        if (finished[part] || !isPainted(now.factory, part)) return
        finished[part] = steps
        splash(part, 90)
        sparks.splash(centreOf(inletOf(part)), colourOf(part), 30, steps)
      })
      // When all is painted, each part splashes once more, one after another.
      const last = Math.max(...finished.map((step) => step ?? Infinity))
      PARTS.forEach((_, part) => {
        if (steps === last + 30 + part * 12) splash(part, 40)
      })
    },
  }
}
