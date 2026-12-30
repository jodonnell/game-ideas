import { Container, Graphics } from "pixi.js"
import { lackOf, type Colour } from "../sim/colour"
import { isPainted, type Factory } from "../sim/factory"
import { CELL, centreOf, inletOf } from "../sim/ground"
import { PARTS } from "../sim/picture"
import { blobLook } from "./belts"
import { ease, type Moment } from "./moment"
import { paintOf } from "./paint"
import { drawIcon } from "./picture"

const DARK = 0x33343a
const TRAY_WIDTH = 84

/** Comes up from behind an inlet: the wrong blob, and what it should have more of. */
const createAdvice = () => {
  const tray = new Container()
  const back = new Graphics()
    .roundRect(-TRAY_WIDTH / 2, 0, TRAY_WIDTH, 46, 10)
    .fill(DARK)
  const wrongBlob = new Graphics(blobLook)
  wrongBlob.position.set(-28, 16)
  const cross = new Graphics()
    .moveTo(-4, -4)
    .lineTo(4, 4)
    .moveTo(4, -4)
    .lineTo(-4, 4)
    .stroke({ width: 3, color: 0xffffff, cap: "round" })
  cross.position.copyFrom(wrongBlob.position)
  const plus = new Graphics()
    .rect(-6, -1.5, 12, 3)
    .rect(-1.5, -6, 3, 12)
    .fill(0xffffff)
  plus.position.set(-7, 16)
  const drops = [0, 1].map((i) => {
    const drop = new Graphics(blobLook)
    drop.position.set(13 + i * 18, 16)
    return drop
  })
  tray.addChild(back, wrongBlob, cross, plus, ...drops)
  tray.x = 26
  let out = 0
  return {
    tray,
    draw(wrong: Colour | null, wants: Colour, moment: Moment) {
      out = ease(out, wrong ? 1 : 0, 0.15, moment)
      tray.visible = out > 0.02
      tray.y = -26 - out * 33
      if (!wrong) return
      wrongBlob.tint = paintOf(wrong)
      const lacks = lackOf(wrong, wants)
      drops.forEach((drop, i) => {
        drop.visible = i < lacks.length
        if (i < lacks.length) drop.tint = paintOf(lacks[i])
      })
    },
  }
}

const createInlet = (part: number) => {
  const { id, wants } = PARTS[part]
  const colour = paintOf(wants)
  const inlet = new Container()
  inlet.position.copyFrom(centreOf(inletOf(part)))
  const plate = new Graphics()
    .roundRect(-CELL / 2, -29, 92, 58, 12)
    .fill(DARK)
    .roundRect(-CELL / 2 + 3, -26, 86, 52, 10)
    .fill(0xe9e6df)
    .roundRect(-CELL / 2 - 2, -17, 24, 34, 6)
    .fill(DARK)
  const icon = drawIcon(id, colour, 40)
  icon.x = 42
  const advice = createAdvice()
  const tick = new Graphics()
    .moveTo(-6, 0)
    .lineTo(-2, 5)
    .lineTo(7, -6)
    .stroke({ width: 4, color: 0xffffff, cap: "round", join: "round" })
  tick.x = -8
  inlet.addChild(advice.tray, plate, icon, tick)
  return {
    inlet,
    draw(factory: Factory, moment: Moment) {
      const { wrong } = factory.parts[part]
      const isDone = isPainted(factory, part)
      advice.draw(wrong, wants, moment)
      tick.visible = isDone
    },
  }
}

export const createInlets = () => {
  const inlets = new Container()
  const all = PARTS.map((_, part) => createInlet(part))
  inlets.addChild(...all.map(({ inlet }) => inlet))
  return {
    inlets,
    draw: (factory: Factory, moment: Moment) =>
      all.forEach((inlet) => inlet.draw(factory, moment)),
  }
}
