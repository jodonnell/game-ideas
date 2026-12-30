import { Container, Graphics } from "pixi.js"
import type { View } from "@/src/session/game"
import { fallingAside } from "./draw/aside"
import { createBackdrop } from "./draw/backdrop"
import { createCamera } from "./draw/camera"
import { createEffects } from "./draw/effects"
import { createFigure, type Figure } from "./draw/figure"
import { gloating } from "./draw/gloat"
import { createHud } from "./draw/hud"
import { createMenu } from "./draw/menu"
import { createMessage } from "./draw/message"
import { createNumbers } from "./draw/numbers"
import { arriving } from "./draw/arrival"
import { createReactions } from "./draw/reactions"
import { createSaying, STARTLED } from "./draw/saying"
import { arrivesAt, LAST_FIGHT } from "./sim/fights"
import { createRoom } from "./draw/room"
import { SOUNDS } from "./draw/sounds"
import {
  drawAim,
  drawBars,
  drawGuard,
  drawShadows,
  drawShots,
  drawSigns,
} from "./draw/signs"
import { drawSpoils } from "./draw/spoils"
import type { Fighter } from "./sim/fighter"
import type { State } from "./sim/rules"

/** Where somebody is in between two steps. */
const between = (before: Fighter, now: Fighter, alpha: number): Fighter => ({
  ...now,
  x: before.x + (now.x - before.x) * alpha,
  height: before.height + (now.height - before.height) * alpha,
})

const all = ({ player, enemies }: State): Fighter[] => [...enemies, player]

export const createView = (field: Container): View<State> => {
  const world = new Container()
  const under = new Graphics()
  const figures = new Container({ sortableChildren: true })
  const over = new Graphics()
  const shade = new Graphics()
  field.addChild(world)
  const room = createRoom(world)
  world.addChild(under, figures)
  const numbers = createNumbers(world)
  // No number hides a mark.
  world.addChild(over)
  const hud = createHud(field)
  const menu = createMenu(field)
  const message = createMessage(field)
  const sayingFor = createSaying()
  field.addChild(shade)

  const effects = createEffects()
  const camera = createCamera(world, shade)
  const backdrop = createBackdrop()
  const react = createReactions(effects, camera, backdrop, numbers)
  const shown = new Map<number, Figure>()
  let clock = 0
  let fight = -1
  /** For how many steps this fight has been going on. */
  let since = 0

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
      room.enter(fight)
      shown.forEach((figure) => figure.destroy())
      shown.clear()
    }
    since = isNew ? 0 : since + 1
    const isStopped = before.stop > 0
    if (!isStopped) clock += 1
    for (const each of all(now)) {
      const mood = {
        clock,
        lights: now.hands.lights,
        hasWon: now.decided > 0 && each.health > 0,
        isStartled: now.decided >= STARTLED && now.fight < LAST_FIGHT,
        isAboutToJump: now.hands.wish?.what === "jump",
      }
      figureOf(each).step(each, mood, isStopped)
    }
    now.landed.forEach(({ on, isBlocked, isShrugged }) => {
      // White would hide that they are blue, and look as if it had stopped them.
      if (!isBlocked && !isShrugged) shown.get(on)?.flash()
    })
    if (!isStopped) effects.step()
    backdrop.step()
    numbers.step()
    react(before, now, isNew)
    now.enemies.forEach((each) => {
      if (since !== arrivesAt(each.id)) return
      effects.dust(each.x, 10)
      camera.jolt(each.kind === "knight" ? 0.7 : 0.25, 0)
      SOUNDS.land()
    })
    camera.step(now, isNew)
    hud.step(now)
    menu.step(now, since)
    message.step(sayingFor(now, since))
  }

  return {
    onStep,
    draw(before, now, alpha) {
      room.draw(clock)
      under.clear()
      over.clear()
      backdrop.draw(under)
      // In a new fight, nobody comes from where they were in the last one.
      const from = all(before.fight === now.fight ? before : now)
      const isLost = now.player.health === 0
      // Effects are ahead of their last step, and hold still as soon as all stops.
      // Shots are behind it, and do so a step later.
      const still = now.stop > 0 ? 0 : alpha
      const decided = now.decided + (now.decided > 0 ? still : 0)
      const fighters = all(now).map((each, i) => {
        const at = arriving(between(from[i], each, alpha), since + alpha)
        return isLost
          ? gloating(at, now.player, decided)
          : fallingAside(at, now.player, decided)
      })
      const hero = fighters[fighters.length - 1]
      drawShadows(under, fighters)
      const ink = backdrop.isBright() ? "#15121f" : null
      // Nothing but the blow is to be seen then, nor signs once it is decided.
      const isSigned = !ink && now.decided === 0
      if (isSigned) {
        drawSigns(under, over, fighters, still, clock)
        drawAim(under, hero)
      }
      for (const each of fighters) {
        figureOf(each).draw(each, alpha, clock, ink, now.decided === 0)
      }
      drawShots(over, now.shots, before.stop > 0 ? 1 : alpha, clock)
      drawGuard(over, fighters)
      if (isSigned) drawBars(over, fighters)
      effects.draw(under, over, still)
      if (!ink) drawSpoils(over, hero, now.fight, now.decided, clock)
      numbers.draw()
      camera.draw(now, alpha, since)
      hud.draw(now)
      menu.draw(now.fight, since + alpha)
      message.draw(alpha)
    },
  }
}
