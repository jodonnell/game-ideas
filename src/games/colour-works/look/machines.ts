import { Container, Graphics, GraphicsContext } from "pixi.js"
import {
  feedsOf,
  MIX_STEPS,
  PUMP_STEPS,
  type Factory,
  type Thing,
} from "../sim/factory"
import { centreOf, SIDES } from "../sim/ground"
import { paintOf } from "./paint"
import { angleOf } from "./way"

const DARK = 0x33343a
const METAL = 0xd9dade
const SHADE = 0xb4b6bc

const nozzle = new GraphicsContext()
  .roundRect(6, -10, 15, 20, 3)
  .fill(DARK)
  .roundRect(6, -8, 13, 16, 2)
  .fill(SHADE)
  .poly([10, -4.5, 15.5, 0, 10, 4.5])
  .fill(DARK)

const pumpBody = new GraphicsContext()
  .circle(0, 2, 18)
  .fill({ color: 0x000000, alpha: 0.2 })
  .circle(0, 0, 17)
  .fill(DARK)
  .circle(0, 0, 15)
  .fill(METAL)
  .circle(0, 0, 11)
  .fill(DARK)

const mixerBody = new GraphicsContext()
  .roundRect(-19, -16, 38, 37, 11)
  .fill({ color: 0x000000, alpha: 0.2 })
  .roundRect(-19, -19, 38, 38, 11)
  .fill(DARK)
  .roundRect(-17, -17, 34, 34, 9)
  .fill(METAL)
  .circle(0, 0, 13.5)
  .fill(DARK)

const pool = new GraphicsContext().circle(0, 0, 12).fill(0xffffff)
const paddle = new GraphicsContext()
  .moveTo(-9, 0)
  .bezierCurveTo(-4, -6, 4, 6, 9, 0)
  .stroke({ width: 3.5, color: 0xffffff, cap: "round" })
const wanted = new GraphicsContext()
  .circle(0, 0, 5.5)
  .fill({ color: 0xffffff, alpha: 0.95 })
  .rect(-3, -1, 6, 2)
  .rect(-1, -3, 2, 6)
  .fill(DARK)

/** Grows a little past its size and back, `share` of the time gone by. */
const pop = (share: number) => {
  const rest = 1 - Math.min(1, share)
  return 1 - rest ** 2 * Math.cos(share * 5) * 0.5
}

const createMachine = (kind: "pump" | "mixer", since: number) => {
  const machine = new Container()
  const exit = new Graphics(nozzle)
  const body = new Graphics(kind === "pump" ? pumpBody : mixerBody)
  const paint = new Graphics(pool)
  const arm = new Graphics(paddle)
  const asks = SIDES.map(() => new Graphics(wanted))
  machine.addChild(exit, body, paint)
  if (kind === "mixer") machine.addChild(arm, ...asks)
  let turned = 0
  return {
    kind,
    machine,
    draw(
      thing: Extract<Thing, { kind: "pump" | "mixer" }>,
      feeds: ReturnType<typeof feedsOf>,
      time: number,
      alpha: number,
    ) {
      machine.scale.set(pop((time - since) / 14))
      exit.rotation = angleOf(thing.to)
      const wait = Math.max(0, thing.wait - alpha)
      if (thing.kind === "pump") {
        paint.tint = paintOf(thing.colour)
        paint.scale.set(0.62 + 0.28 * (1 - wait / PUMP_STEPS))
        return
      }
      const isMixing = thing.colour !== null
      if (thing.colour) paint.tint = paintOf(thing.colour)
      paint.visible = isMixing
      if (isMixing && wait > 0) turned = (1 - wait / MIX_STEPS) * Math.PI
      arm.rotation = turned
      arm.alpha = isMixing ? 0.75 : 0.25
      const inlets = feeds.filter((side) => side !== thing.to)
      SIDES.forEach((side, i) => {
        const ask = asks[i]
        ask.visible =
          inlets.length < 2 && side !== thing.to && !feeds.includes(side)
        const far = 15 + Math.sin(time / 10) * 1.5
        ask.position.set(
          Math.cos(angleOf(side)) * far,
          Math.sin(angleOf(side)) * far,
        )
      })
    },
  }
}

export const createMachines = () => {
  const machines = new Container()
  const shown = new Map<number, ReturnType<typeof createMachine>>()
  const forget = (cell: number) => {
    shown.get(cell)?.machine.destroy({ children: true })
    shown.delete(cell)
  }
  return {
    machines,
    draw({ things }: Factory, time: number, alpha: number) {
      things.forEach((thing, cell) => {
        if (!thing || thing.kind === "belt") {
          forget(cell)
          return
        }
        if (shown.get(cell)?.kind !== thing.kind) {
          forget(cell)
          const fresh = createMachine(thing.kind, time)
          fresh.machine.position.copyFrom(centreOf(cell))
          machines.addChild(fresh.machine)
          shown.set(cell, fresh)
        }
        shown.get(cell)?.draw(thing, feedsOf(things, cell), time, alpha)
      })
    },
  }
}
