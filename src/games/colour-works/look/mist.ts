import { Container, FillGradient, Graphics, GraphicsContext } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { ease, type Moment } from "./moment"

/** A round light that is gone at its edge, of white, to be tinted. */
export const softLight = new GraphicsContext().circle(0, 0, 100).fill(
  new FillGradient({
    type: "radial",
    center: { x: 0.5, y: 0.5 },
    innerRadius: 0,
    outerCenter: { x: 0.5, y: 0.5 },
    outerRadius: 0.5,
    textureSpace: "local",
    colorStops: [
      { offset: 0, color: "rgba(255,255,255,1)" },
      { offset: 0.35, color: "rgba(255,255,255,0.62)" },
      { offset: 0.7, color: "rgba(255,255,255,0.16)" },
      { offset: 1, color: "rgba(255,255,255,0)" },
    ],
  }),
)

const BANKS = Array.from({ length: 11 }, (_, i) => ({
  // Steps that never fall into rows.
  x: (i * 0.7549) % 1,
  y: (i * 0.5698 + 0.12) % 1,
  wide: 2.6 + (i % 3) * 0.7,
  high: 0.55 + (i % 4) * 0.16,
  speed: 5 + (i % 4) * 3,
}))
/** Hollows and rises in the land, where less or more light falls. */
const createRelief = () => {
  const relief = new Container()
  for (let i = 0; i < 16; i += 1) {
    const patch = new Graphics(softLight)
    const isLit = i % 2 === 0
    patch.position.set(
      ((i * 0.6181 + 0.2) % 1) * FIELD.width * 0.72,
      ((i * 0.7549 + 0.05) % 1) * FIELD.height,
    )
    patch.scale.set(1.5 + (i % 3) * 0.5, 0.7 + (i % 4) * 0.2)
    patch.rotation = -0.2 + (i % 5) * 0.1
    patch.tint = isLit ? 0xdfe8f5 : 0x10141f
    patch.alpha = isLit ? 0.2 : 0.26
    relief.addChild(patch)
  }
  // It never changes, so it is drawn only once.
  relief.cacheAsTexture(true)
  return relief
}

/** Hangs before the picture, around the foot of the hill, until it wakes up. */
export const createHaze = (width: number, height: number) => {
  const haze = new Container()
  const banks = [0.08, 0.42, 0.7, 0.95].map((x, i) => {
    const look = new Graphics(softLight)
    look.scale.set(2.1, 0.62 + (i % 2) * 0.25)
    look.tint = 0xe6ecf7
    haze.addChild(look)
    return { look, x, y: 0.7 + (i % 3) * 0.09 }
  })
  let left = 1
  return {
    haze,
    draw(moment: Moment) {
      const { ages, seconds } = moment
      const asleep = ages.filter((age) => age === null).length / ages.length
      left = ease(left, asleep, 0.02, moment)
      haze.visible = left > 0.01
      haze.alpha = left * 0.42
      banks.forEach(({ look, x, y }, i) => {
        look.x = x * width + Math.sin(seconds * 0.13 + i * 2) * 50
        look.y = y * height
      })
    },
  }
}

/** Lies over the land while it sleeps, and lifts part by part as it wakes up. */
export const createMist = () => {
  const mist = new Container()
  const banks = BANKS.map((bank) => {
    const look = new Graphics(softLight)
    look.scale.set(bank.wide, bank.high)
    look.tint = 0xe6ecf7
    return { ...bank, look }
  })
  mist.addChild(createRelief(), ...banks.map(({ look }) => look))
  let left = 1
  return {
    mist,
    draw(moment: Moment) {
      const { ages, seconds } = moment
      const asleep = ages.filter((age) => age === null).length / ages.length
      left = ease(left, asleep, 0.02, moment)
      mist.alpha = left
      mist.visible = left > 0.01
      const round = FIELD.width + 700
      for (const { look, x, y, speed } of banks) {
        look.x = ((x * round + seconds * speed) % round) - 350
        look.y = y * FIELD.height + Math.sin(seconds * 0.2 + x * 9) * 14
        look.alpha = 0.24 + 0.1 * Math.sin(seconds * 0.35 + y * 20)
      }
    },
  }
}
