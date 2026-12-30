import { Container, Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import type { bandOf, State } from "../sim/rules"
import { PARTS } from "../sim/score"
import { mix } from "./shapes"

const DARK = 0x120d18

/** The small lights that follow the runner, one for each instrument. */
const COLORS: Readonly<Record<(typeof PARTS)[number]["name"], number>> = {
  bassoon: 0xff9d5c,
  plucks: 0x9be36b,
  bows: 0x6fd3ff,
  drums: 0xff6f91,
  horns: 0xffd84d,
  cymbal: 0xf4f0ff,
}

export const createBand = () => {
  const container = new Container()
  const lights = PARTS.map(({ name }, i) => {
    const color = COLORS[name]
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
    light.addChild(halo, body)
    light.visible = false
    container.addChild(light)
    return {
      name,
      light,
      halo,
      place: { x: -80, y: 200 + i * 20 } as Vector,
      energy: 0,
      /** When it was knocked away, in steps. */
      lostAt: null as number | null,
    }
  })
  let lastTime = 0

  return {
    container,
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
    ) {
      const passed = Math.min(6, Math.max(0, time - lastTime))
      lastTime = time
      lights.forEach((each, i) => {
        const isIn = band.includes(each.name)
        if (isIn) {
          if (!each.light.visible || each.lostAt !== null) {
            // It comes flying in from behind.
            if (!each.light.visible) each.place = { x: -60, y: runner.y - 200 }
            each.lostAt = null
            each.light.visible = true
          }
          const to = {
            x: runner.x - 122 - i * 33,
            y:
              runner.y -
              104 -
              (i % 2) * 44 +
              9 * Math.sin(beat * Math.PI + i * 1.7) -
              24 * each.energy,
          }
          const share = 1 - (0.9 - i * 0.012) ** passed
          each.place = {
            x: mix(each.place.x, to.x, share),
            y: mix(each.place.y, to.y, share),
          }
          each.light.alpha = 1
          each.light.rotation = 0.2 * Math.sin(beat * Math.PI + i)
        } else if (each.light.visible) {
          each.lostAt ??= time
          const gone = time - each.lostAt
          // Knocked away, it tumbles up and out of sight.
          each.place = {
            x: each.place.x - 5 * passed,
            y: each.place.y + (gone * 0.12 - 6) * passed,
          }
          each.light.rotation = gone * 0.3
          each.light.alpha = Math.max(0, 1 - gone / 70)
          if (gone > 70) each.light.visible = false
        }
        each.energy *= 0.88 ** passed
        each.light.position.set(each.place.x, each.place.y)
        each.light.scale.set(1.15 + 0.35 * each.energy)
        each.halo.scale.set(1 + 1.2 * each.energy)
      })
    },
  }
}
