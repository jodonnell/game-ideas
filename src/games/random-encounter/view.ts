import { Container, Graphics } from "pixi.js"
import type { View } from "@/src/session/game"
import { FIELD } from "@/src/sim/field"
import { createBackdrop } from "./draw/backdrop"
import { createCamera } from "./draw/camera"
import { createEffects } from "./draw/effects"
import { createFigure, type Figure } from "./draw/figure"
import { createHud } from "./draw/hud"
import { createNumbers } from "./draw/numbers"
import { createReactions } from "./draw/reactions"
import { createRoom } from "./draw/room"
import {
  drawBars,
  drawGuard,
  drawShadows,
  drawShots,
  drawSigns,
} from "./draw/signs"
import type { Fighter } from "./sim/fighter"
import type { State } from "./sim/rules"

/** Where the feet are, down from the top. */
const FLOOR = 590

const all = ({ player, enemies }: State): Fighter[] => [...enemies, player]

export const createView = (field: Container): View<State> => {
  const world = new Container()
  const under = new Graphics()
  const figures = new Container({ sortableChildren: true })
  const over = new Graphics()
  const shade = new Graphics()
  field.addChild(world)
  const room = createRoom(world)
  world.addChild(under, figures, over)
  const numbers = createNumbers(world)
  const hud = createHud(field)
  field.addChild(shade)

  const effects = createEffects()
  const camera = createCamera(world, shade, {
    x: FIELD.width / 2,
    y: FLOOR,
  })
  const backdrop = createBackdrop()
  const react = createReactions(effects, camera, backdrop, numbers)
  const shown = new Map<number, Figure>()
  let clock = 0
  let fight = -1

  const figureOf = (fighter: Fighter): Figure => {
    const known = shown.get(fighter.id)
    if (known) return known
    const figure = createFigure(figures, fighter)
    shown.set(fighter.id, figure)
    return figure
  }

  const onStep = (before: State, now: State) => {
    const isNew = now.fight !== fight
    if (isNew) {
      fight = now.fight
      shown.forEach((figure) => figure.destroy())
      shown.clear()
    }
    const isStopped = before.stop > 0
    if (!isStopped) clock += 1
    for (const each of all(now)) {
      const mood = {
        clock,
        walked: 0,
        lights: now.hands.lights,
        hasWon: now.decided > 0 && each.health > 0,
      }
      figureOf(each).step(each, mood, isStopped)
    }
    now.landed.forEach(({ on, isBlocked }) => {
      if (!isBlocked) shown.get(on)?.flash()
    })
    if (!isStopped) effects.step()
    backdrop.step()
    numbers.step()
    react(before, now, isNew)
    camera.step(now, isNew)
    hud.step(now, isNew)
  }

  return {
    onStep,
    draw(before, now, alpha) {
      room.draw(clock)
      under.clear()
      over.clear()
      backdrop.draw(under)
      drawShadows(under, all(now))
      drawSigns(under, over, now, clock)
      // In a new fight, nobody comes from where they were in the last one.
      const ink = backdrop.isBright() ? "#15121f" : null
      const from = before.fight === now.fight ? before : now
      for (const each of all(now)) {
        const was = all(from).find(({ id }) => id === each.id) ?? each
        figureOf(each).draw(was, each, alpha, clock, ink, now.decided === 0)
      }
      drawShots(over, from, now, alpha, clock)
      drawGuard(over, now.player)
      drawBars(over, now)
      effects.draw(under, over, now.stop > 0 ? 0 : alpha)
      numbers.draw()
      camera.draw(now, alpha)
      hud.draw(now)
    },
  }
}
