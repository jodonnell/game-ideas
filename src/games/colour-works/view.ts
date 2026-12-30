import type { Container } from "pixi.js"
import type { View } from "@/src/session/game"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import { createBelts } from "./look/belts"
import { createContents } from "./look/contents"
import { createCursor } from "./look/cursor"
import { createGround } from "./look/ground"
import { createHints } from "./look/hints"
import { createInlets } from "./look/inlets"
import { createMachines } from "./look/machines"
import type { Moment } from "./look/moment"
import { paintOf } from "./look/paint"
import { createPanorama, frameLeft } from "./look/panorama"
import { createPicture, middleOf } from "./look/picture"
import { createSign } from "./look/sign"
import { createSparks } from "./look/sparks"
import { createSounds } from "./look/sounds"
import { createToys } from "./look/toys"
import { BLUE, RED, YELLOW } from "./sim/colour"
import { cellAt, centreOf } from "./sim/ground"
import { isPainted, reached } from "./sim/factory"
import { PARTS } from "./sim/picture"
import type { State } from "./sim/rules"

export const createView = (field: Container): View<State> => {
  const ground = createGround([BLUE, YELLOW, RED])
  const belts = createBelts()
  const machines = createMachines()
  const panorama = createPanorama()
  const picture = createPicture()
  const inlets = createInlets()
  const hints = createHints()
  const cursor = createCursor()
  const contents = createContents()
  const sparks = createSparks()
  const sign = createSign()
  const toys = createToys({ sparks, pokePicture: picture.poke })
  const playSounds = createSounds()
  field.addChild(
    ground.ground,
    belts.belts,
    machines.machines,
    panorama.panorama,
    picture.picture,
    toys.toys,
    inlets.inlets,
    hints.hints,
    sparks.sparks,
    sign.sign,
    cursor.cursor,
    contents.contents,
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
        cursor.lineAt(now),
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
      picture.draw(now, moment)
      sparks.draw(time)
      sign.draw(now.mixers, moment)
      toys.draw(moment)
      inlets.draw(now.factory, moment)
      inlets.inlets.alpha = frameLeft(moment)
      hints.draw(now, moment)
      cursor.draw(now, time)
      contents.draw(now, moment)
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
        splash(part, 45)
      })
      // When all is painted, each part splashes once more, one after another.
      const last = Math.max(...finished.map((step) => step ?? Infinity))
      toys.onStep(before, now, steps - last, steps)
      PARTS.forEach((_, part) => {
        if (steps === last + 30 + part * 12) splash(part, 40)
      })
    },
  }
}
