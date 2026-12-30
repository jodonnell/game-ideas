import { Container, Graphics } from "pixi.js"
import type { View } from "@/src/session/game"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { createBelts } from "./look/belts"
import { createGround } from "./look/ground"
import { createHints } from "./look/hints"
import { createInlets } from "./look/inlets"
import { createMachines } from "./look/machines"
import { createPicture } from "./look/picture"
import { createSounds } from "./look/sounds"
import { clicked } from "./sim/building"
import { BLUE, RED, YELLOW } from "./sim/colour"
import { CELL, cellAt, centreOf } from "./sim/ground"
import type { State } from "./sim/rules"

/** Marks the cell that the player points at, and shows what a click does there. */
const createCursor = () => {
  const cursor = new Container()
  const box = new Graphics()
    .roundRect(-CELL / 2 + 1, -CELL / 2 + 1, CELL - 2, CELL - 2, 8)
    .stroke({ width: 2.5, color: 0xffffff })
  const ghost = createMachines()
  ghost.machines.alpha = 0.5
  cursor.addChild(ghost.machines, box)
  return {
    cursor,
    draw({ cursor: place, factory, drag, sweep }: State, time: number) {
      const cell = cellAt(place)
      box.visible = cell !== null
      if (cell !== null) box.position.copyFrom(centreOf(cell))
      const isFree = cell !== null && !drag && !sweep && !factory.things[cell]
      const thing = isFree ? clicked(factory.things, cell) : null
      const things =
        thing && cell !== null ? factory.things.with(cell, thing) : []
      ghost.machines.visible = thing !== null
      ghost.draw(
        {
          ...factory,
          things: things.map((each, i) => (i === cell ? each : null)),
        },
        time,
        0,
      )
    },
  }
}

export const createView = (field: Container): View<State> => {
  const ground = createGround([BLUE, YELLOW, RED])
  const belts = createBelts()
  const machines = createMachines()
  const picture = createPicture()
  const inlets = createInlets()
  const hints = createHints()
  const cursor = createCursor()
  const playSounds = createSounds()
  field.addChild(
    ground.ground,
    belts.belts,
    machines.machines,
    picture.picture,
    inlets.inlets,
    hints.hints,
    cursor.cursor,
  )
  /** Counted on when the picture is painted, too, as the lakes don't stop. */
  let steps = 0

  return {
    draw(_before, now, alpha) {
      const time = steps - 1 + alpha
      const seconds = time / STEPS_PER_SECOND
      ground.draw(seconds)
      belts.draw(now.factory, time, alpha)
      machines.draw(now.factory, time, alpha)
      picture.draw(now.factory, seconds)
      inlets.draw(now.factory)
      hints.draw(now, seconds)
      cursor.draw(now, time)
    },
    onStep(before, now) {
      steps += 1
      playSounds(before, now)
    },
  }
}
