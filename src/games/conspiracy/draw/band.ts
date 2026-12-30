import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import type { bandOf, State } from "../sim/rules"
import { PARTS } from "../sim/score"
import { GROUND } from "./place"
import { PART_COLORS } from "./playing"
import { clamp, mix } from "./shapes"

const DARK = 0x120d18
/** For how long one can be seen that is knocked away, in steps */
const GONE_STEPS = 75
/** How long a ring is seen around one that joins, or is back, in steps */
const JOINS = 30
/** More steps than this aren't drawn one after the other. */
const FAR = 30

/** The small lights that follow the runner, one for each instrument. */
export const createBand = () => {
  const container = new Container()
  /** Whoever is knocked away flies past in front of the runner. */
  const front = new Container()
  const lights = PARTS.map(({ name }, i) => {
    const color = PART_COLORS[name]
    const light = new Container()
    const halo = new Graphics()
      .circle(0, 0, 30)
      .fill({ color, alpha: 0.1 })
      .circle(0, 0, 20)
      .fill({ color, alpha: 0.18 })
    const body = new Graphics()
      .poly([-9, -8, -13, -20, -2, -11])
      .poly([9, -8, 13, -20, 2, -11])
      .circle(0, 0, 12)
      .fill(color)
      .stroke({ width: 3, color: DARK })
      .circle(-1, -1, 2.6)
      .circle(6, -1, 2.6)
      .fill(DARK)
    // What it looks like when it is knocked out of the band
    const gasp = new Graphics()
      .circle(-4, -3, 5)
      .circle(6, -3, 5)
      .fill(0xffffff)
      .stroke({ width: 1.5, color: DARK })
      .circle(-4, -3, 1.8)
      .circle(6, -3, 1.8)
      .ellipse(1, 6, 3, 4)
      .fill(DARK)
    const ring = new Graphics()
      .circle(0, 0, 30)
      .stroke({ width: 5, color, alpha: 0.9 })
    light.addChild(halo, ring, body, gasp)
    light.visible = false
    container.addChild(light)
    return {
      name,
      light,
      halo,
      ring,
      gasp,
      /** Where it was when it was knocked away. */
      from: { x: 0, y: 0 } as Vector,
      place: { x: -80, y: 200 + i * 20 } as Vector,
      energy: 0,
      /** When it was knocked away, in steps. */
      lostAt: null as number | null,
      /** When it came in, in steps. */
      cameAt: null as number | null,
    }
  })
  let lastTime = 0

  return {
    container,
    front,
    /** An instrument is heard, so its light jumps. */
    sound(voice: State["notes"][number]["voice"], force: number) {
      const own = lights.find(({ name }) => name === voice)
      if (own) own.energy = Math.max(own.energy, force)
    },
    draw(
      band: ReturnType<typeof bandOf>,
      runner: Vector,
      time: number,
      beat: number,
      /** Whoever isn't in it was knocked out, and didn't just go. */
      isKnocked = true,
    ) {
      const passed = Math.min(6, Math.abs(time - lastTime))
      // The run goes back, or is seen from somewhere else on.
      const isBackwards = time < lastTime
      const isElsewhere = isBackwards || time > lastTime + FAR
      lastTime = time
      lights.forEach((each, i) => {
        const isIn = band.includes(each.name)
        if (isElsewhere) {
          // Nobody is seen to go at that moment, or to have joined meanwhile.
          const isBack = isIn && (!each.light.visible || each.lostAt !== null)
          each.cameAt = isBack && isBackwards ? time : null
          each.lostAt = null
          each.light.visible = isIn
          container.addChild(each.light)
        }
        /** How far it is on its way out */
        let gone = 0
        if (isIn) {
          if (!each.light.visible || each.lostAt !== null) {
            // It comes flying in from behind.
            if (!each.light.visible) each.place = { x: -60, y: runner.y - 200 }
            each.lostAt = null
            each.cameAt = time
            each.light.visible = true
            container.addChild(each.light)
          }
          const to = {
            x: runner.x - 112 - i * 27,
            y:
              runner.y -
              104 -
              (i % 2) * 44 +
              9 * Math.sin(beat * Math.PI + i * 1.7) -
              24 * each.energy,
          }
          const share = isElsewhere ? 1 : 1 - (0.9 - i * 0.012) ** passed
          each.place = {
            x: mix(each.place.x, to.x, share),
            y: mix(each.place.y, to.y, share),
          }
          each.light.alpha = 1
          each.light.rotation = 0.2 * Math.sin(beat * Math.PI + i)
        } else if (!isKnocked) {
          each.light.alpha *= 0.8 ** passed
          if (each.light.alpha < 0.02) each.light.visible = false
        } else if (each.light.visible) {
          if (each.lostAt === null) {
            each.lostAt = time
            front.addChild(each.light)
            each.from = each.place
          }
          gone = (time - each.lostAt) / GONE_STEPS
          // Knocked away, it goes head over heels past the runner, and is left behind.
          const high = 290 * 4 * gone * (1 - gone)
          each.place = {
            x: mix(each.from.x, 40, gone) + 250 * Math.sin(Math.PI * gone),
            y: mix(each.from.y, GROUND - 10, gone) - high,
          }
          each.light.rotation = -gone * 14
          if (gone >= 1) each.light.visible = false
        }
        each.energy *= 0.88 ** passed
        each.light.position.set(each.place.x, each.place.y)
        each.light.scale.set(
          1.15 + 0.35 * each.energy + 1.1 * Math.sin(Math.PI * gone),
        )
        each.gasp.visible = gone > 0
        const came =
          each.cameAt === null ? 1 : clamp((time - each.cameAt) / JOINS)
        const isLeaving = gone > 0 && gone < 0.3
        const isJoining = isIn && isKnocked && came < 1
        each.ring.visible = isLeaving || isJoining
        // Away from the one that goes, and towards the one that comes
        each.ring.scale.set(isJoining ? 3.4 - 2.6 * came : 1 + 7 * gone)
        each.ring.alpha = isJoining ? came : 1 - gone / 0.3
        each.halo.scale.set(1 + 1.2 * each.energy)
      })
    },
  }
}
