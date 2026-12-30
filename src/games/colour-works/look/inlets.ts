import { Container, Graphics } from "pixi.js"
import { isPainted, type Factory } from "../sim/factory"
import { CELL, centreOf, inletOf } from "../sim/ground"
import { PARTS } from "../sim/picture"
import { blobLook } from "./belts"
import { paintOf } from "./paint"
import { drawIcon } from "./picture"

const DARK = 0x33343a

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
  const wrongBlob = new Graphics(blobLook)
  wrongBlob.position.set(-8, 0)
  const cross = new Graphics()
    .moveTo(-5, -5)
    .lineTo(5, 5)
    .moveTo(5, -5)
    .lineTo(-5, 5)
    .stroke({ width: 3, color: 0xffffff, cap: "round" })
  cross.position.copyFrom(wrongBlob.position)
  const tick = new Graphics()
    .moveTo(-6, 0)
    .lineTo(-2, 5)
    .lineTo(7, -6)
    .stroke({ width: 4, color: 0xffffff, cap: "round", join: "round" })
  tick.x = -8
  inlet.addChild(plate, icon, wrongBlob, cross, tick)
  return {
    inlet,
    draw(factory: Factory) {
      const { wrong } = factory.parts[part]
      const isDone = isPainted(factory, part)
      wrongBlob.visible = wrong !== null
      cross.visible = wrong !== null
      if (wrong) wrongBlob.tint = paintOf(wrong)
      tick.visible = isDone
      icon.alpha = isDone ? 0.35 : 1
    },
  }
}

export const createInlets = () => {
  const inlets = new Container()
  const all = PARTS.map((_, part) => createInlet(part))
  inlets.addChild(...all.map(({ inlet }) => inlet))
  return {
    inlets,
    draw: (factory: Factory) => all.forEach((inlet) => inlet.draw(factory)),
  }
}
