import { Container, Graphics, GraphicsContext } from "pixi.js"
import { STEPS_PER_SECOND } from "@/src/sim/pace"
import {
  inputsOf,
  isAllPainted,
  isTaken,
  MIX_STEPS,
  PUMP_STEPS,
  readyAt,
  type Factory,
  type Mixer,
  type Thing,
  type Things,
} from "../sim/factory"
import {
  centreOf,
  isLand,
  lakeBeside,
  middleOfLake,
  neighbour,
  opposite,
  SIDES,
  wayTo,
  type Side,
} from "../sim/ground"
import type { Colour } from "../sim/colour"
import { callSize, emptyDrop } from "./drop"
import { markOf } from "./marks"
import { paintOf } from "./paint"
import { angleOf } from "./way"

const DARK = 0x33343a
const METAL = 0xd9dade
const SHADE = 0xb4b6bc

const nozzle = new GraphicsContext()
  .roundRect(8, -11, 17, 22, 4)
  .fill(DARK)
  .roundRect(8, -8.5, 14.5, 17, 2)
  .fill(SHADE)
  .poly([14.5, -5, 20, 0, 14.5, 5])
  .fill(DARK)

const pumpBody = new GraphicsContext()
  .circle(0, 3, 19)
  .fill({ color: 0x000000, alpha: 0.2 })
  .circle(0, 0, 18)
  .fill(DARK)
  .circle(0, 0, 15.5)
  .fill(METAL)
  .circle(0, 0, 11.5)
  .fill(DARK)

/** A mixer that has waited for as long calls for what it lacks. */
const PATIENCE = 2.5 * STEPS_PER_SECOND

/** The rim of a mixer where it waits for paint. */
const PALE = 0.15

/** From the lake to a pump. */
const hose = new GraphicsContext()
  .moveTo(8, 0)
  .lineTo(38, 0)
  .stroke({ width: 13, color: DARK, cap: "round" })
  .moveTo(8, 0)
  .lineTo(38, 0)
  .stroke({ width: 7, color: SHADE, cap: "round" })

export const mixerBody = new GraphicsContext()
  .circle(0, 4, 25)
  .fill({ color: 0x000000, alpha: 0.22 })
  .circle(0, 0, 24)
  .fill(DARK)
  .circle(0, 0, 21.5)
  .fill(METAL)
  .circle(0, 0, 14.5)
  .fill(DARK)

export const pool = new GraphicsContext().circle(0, 0, 13).fill(0xffffff)
/** What a mix looks like while it is turned: light and shade in a whirl. */
const whirl = new GraphicsContext()
  .moveTo(-10, 0)
  .bezierCurveTo(-5, -8, 5, 8, 10, 0)
  .stroke({ width: 4, color: 0xffffff, alpha: 0.55, cap: "round" })
  .moveTo(0, -10)
  .bezierCurveTo(8, -5, -8, 5, 0, 10)
  .stroke({ width: 3, color: 0x000000, alpha: 0.16, cap: "round" })
/** On the rim of a mixer: the paint that comes in on that side. */
const segment = new GraphicsContext()
  .arc(0, 0, 18, -0.62, 0.62)
  .stroke({ width: 5.5, color: 0xffffff, cap: "round" })
const wanted = new GraphicsContext()
  .circle(0, 0, 8.5)
  .fill(0xffffff)
  .rect(-5, -1.5, 10, 3)
  .rect(-1.5, -5, 3, 10)
  .fill(DARK)

/** Grows a little past its size and back, `share` of the time gone by. */
const pop = (share: number) => {
  const rest = 1 - Math.min(1, share)
  return 1 - rest ** 2 * Math.cos(share * 5) * 0.5
}

/** The paint that comes into a cell by a side, if any is there. */
const incoming = (things: Things, cell: number, side: Side): Colour | null => {
  const beside = neighbour(cell, side)
  const thing = beside === null ? null : things[beside]
  if (thing?.kind !== "belt") return thing?.colour ?? null
  const out = opposite(side)
  const lane = thing.lanes.find(
    ({ to, fork }) => to === out || fork?.to === out,
  )
  return lane?.blobs.find(({ to }) => !to || to === out)?.colour ?? null
}

type Machine = Extract<Thing, { kind: "pump" | "mixer" }>

/** What only a mixer has: its rim shows what comes in, and what it lacks. */
const createMixing = (paint: Graphics, since: number) => {
  const mixing = new Container()
  const segments = SIDES.map((side) => {
    const look = new Graphics(segment)
    look.rotation = angleOf(side)
    return look
  })
  const asks = SIDES.map(() => new Graphics(wanted))
  const drops = SIDES.map((side) => {
    const drop = new Graphics(emptyDrop)
    drop.position.set(wayTo(side).x * 25, wayTo(side).y * 25)
    return drop
  })
  const arm = new Graphics(whirl)
  arm.visible = false
  mixing.addChild(...segments, arm, ...asks, ...drops)
  let turned = 0
  /** When it last had all it needs, or nothing at all, or was mixing. */
  let contentAt = since
  let drawnAt = since

  const drawMixer = (
    things: Things,
    cell: number,
    { to, fork, colour }: Mixer,
    wait: number,
    time: number,
    isOpen: boolean,
    isOver: boolean,
  ) => {
    // It keeps the colour of its last mix, so that it is seen what it makes.
    if (colour) {
      paint.tint = paintOf(colour)
      paint.visible = true
      arm.visible = true
      if (wait > 0) turned = (1 - wait / MIX_STEPS) * Math.PI
    }
    arm.rotation = turned
    const feeds = inputsOf(things, cell)
    const waiting = feeds.filter((side) => {
      const beside = neighbour(cell, side)
      return beside !== null && readyAt(things[beside], opposite(side))
    })
    const isShort = feeds.length < 2
    const hasAll = !isShort && waiting.length === feeds.length
    // One that mixes now and then is only slow, and one that is full needs none.
    if (waiting.length === 0 || hasAll || wait > 0 || colour) {
      contentAt = time
    }
    const isCalling = !isOver && time - contentAt > PATIENCE
    const elapsed = Math.max(0, time - drawnAt)
    drawnAt = time
    SIDES.forEach((side, i) => {
      const isFed = feeds.includes(side)
      const beside = neighbour(cell, side)
      const comes = isFed ? incoming(things, cell, side) : null
      segments[i].visible = isFed
      if (comes) segments[i].tint = paintOf(comes)
      // It pales while nothing is ready there: that side holds up the others.
      const isReady =
        waiting.includes(side) || wait > 0 || !isTaken(things, cell, to)
      const goal = isReady || colour ? 1 : PALE
      segments[i].alpha += (goal - segments[i].alpha) * (1 - 0.95 ** elapsed)
      // It asks for a second paint, and shows that it has room for a third.
      asks[i].visible =
        !isOver &&
        (isShort || isOpen) &&
        side !== to &&
        side !== fork?.to &&
        !isFed &&
        beside !== null &&
        isLand(beside)
      asks[i].alpha = isShort ? 1 : 0.7
      asks[i].scale.set(isCalling && isShort ? callSize(time) * 1.2 : 1)
      drops[i].visible = isCalling && isFed && !waiting.includes(side)
      drops[i].scale.set(callSize(time))
      const far = 25 + Math.sin(time / 9) * 2.5
      asks[i].position.set(wayTo(side).x * far, wayTo(side).y * far)
    })
  }
  return { mixing, draw: drawMixer }
}

const createHose = (cell: number) => {
  const line = new Graphics(hose)
  const paint = lakeBeside(cell)
  if (paint) {
    const lake = middleOfLake(paint)
    const { x, y } = centreOf(cell)
    line.rotation = Math.atan2(lake.y - y, lake.x - x)
  }
  return line
}

const createMachine = (kind: Machine["kind"], cell: number, since: number) => {
  const machine = new Container()
  const exits = [new Graphics(nozzle), new Graphics(nozzle)]
  const body = new Graphics(kind === "pump" ? pumpBody : mixerBody)
  const paint = new Graphics(pool)
  const drawnFrom = lakeBeside(cell)
  if (kind === "pump") machine.addChild(createHose(cell))
  machine.addChild(...exits, body, paint)
  if (kind === "pump" && drawnFrom) {
    machine.addChild(new Graphics(markOf(drawnFrom)))
  }
  const mixer = kind === "mixer" ? createMixing(paint, since) : null
  if (mixer) machine.addChild(mixer.mixing)
  paint.visible = kind === "pump"
  return {
    kind,
    machine,
    draw(
      things: Things,
      thing: Machine,
      time: number,
      alpha: number,
      isOpen: boolean,
      isOver: boolean,
    ) {
      machine.scale.set(pop((time - since) / 14))
      const wait = Math.max(0, thing.wait - alpha)
      // It reaches out for as long as its paint has nowhere to go.
      const { fork } = thing
      const inner = kind === "mixer" ? 5 : 0
      exits.forEach((exit, i) => {
        const to = i === 0 ? thing.to : fork?.to
        exit.visible = to !== undefined
        if (!to) return
        const reach = isTaken(things, cell, to) ? 0 : 2 + Math.sin(time / 7) * 3
        exit.rotation = angleOf(to)
        exit.position.set(
          wayTo(to).x * (inner + reach),
          wayTo(to).y * (inner + reach),
        )
      })
      if (thing.kind === "mixer") {
        mixer?.draw(things, cell, thing, wait, time, isOpen, isOver)
      } else {
        if (thing.colour) paint.tint = paintOf(thing.colour)
        paint.scale.set(0.6 + 0.27 * (1 - wait / PUMP_STEPS))
      }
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
    /** Those that `isOpen` show where more can come in. */
    draw(
      factory: Factory,
      time: number,
      alpha: number,
      isOpen: (cell: number) => boolean,
    ) {
      const { things } = factory
      const isOver = isAllPainted(factory)
      things.forEach((thing, cell) => {
        if (!thing || thing.kind === "belt") {
          forget(cell)
          return
        }
        if (shown.get(cell)?.kind !== thing.kind) {
          forget(cell)
          const fresh = createMachine(thing.kind, cell, time)
          fresh.machine.position.copyFrom(centreOf(cell))
          machines.addChild(fresh.machine)
          shown.set(cell, fresh)
        }
        shown.get(cell)?.draw(things, thing, time, alpha, isOpen(cell), isOver)
      })
    },
  }
}
