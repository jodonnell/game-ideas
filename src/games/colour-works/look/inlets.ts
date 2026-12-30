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
/** From one sign in a bubble to the next. */
const STEP = 21

const symbol = (draw: (g: Graphics) => Graphics) =>
  draw(new Graphics()).fill(0xffffff)
const plus = (g: Graphics) => g.rect(-5, -1.5, 10, 3).rect(-1.5, -5, 3, 10)
const arrow = (g: Graphics) =>
  g.rect(-7, -1.5, 9, 3).poly([1, -5.5, 8, 0, 1, 5.5])

/**
 * Comes out over an inlet that got a wrong colour. It is a sum: the blob that
 * came, with more of what it lacks, makes the colour that is wanted.
 */
const createAdvice = (wants: Colour) => {
  const bubble = new Container()
  const back = new Graphics()
  const got = new Graphics(blobLook)
  const lacking = [0, 1].map(() => ({
    sign: symbol(plus),
    drop: new Graphics(blobLook),
  }))
  const makes = symbol(arrow)
  const goal = new Graphics(blobLook)
  goal.tint = paintOf(wants)
  const row = new Container()
  row.addChild(got, ...lacking.flatMap(({ sign, drop }) => [sign, drop]))
  row.addChild(makes, goal)
  bubble.addChild(back, row)
  bubble.position.set(8, -36)
  let out = 0

  /** Sets what is in the row one after another, and the bubble around it. */
  const arrange = (wrong: Colour) => {
    const lacks = lackOf(wrong, wants)
    got.tint = paintOf(wrong)
    lacking.forEach(({ sign, drop }, i) => {
      sign.visible = i < lacks.length
      drop.visible = i < lacks.length
      if (i < lacks.length) drop.tint = paintOf(lacks[i])
    })
    const shown = row.children.filter(({ visible }) => visible)
    shown.forEach((item, i) => {
      item.x = i * STEP
    })
    const width = (shown.length - 1) * STEP
    row.x = -width / 2
    back
      .clear()
      .roundRect(-width / 2 - 17, -16, width + 34, 32, 16)
      .poly([-6, 15, 6, 15, 0, 23])
      .fill(DARK)
  }
  let shown: Colour | null = null
  return {
    bubble,
    draw(wrong: Colour | null, moment: Moment) {
      out = ease(out, wrong ? 1 : 0, 0.15, moment)
      bubble.visible = out > 0.02
      bubble.scale.set(out)
      if (wrong && wrong !== shown) arrange(wrong)
      shown = wrong
    },
  }
}

const createInlet = (part: number) => {
  const { id, wants } = PARTS[part]
  const colour = paintOf(wants)
  const inlet = new Container()
  inlet.position.copyFrom(centreOf(inletOf(part)))
  const plate = new Graphics()
    .roundRect(-CELL / 2, -22, 92, 48, 11)
    .fill({ color: 0x000000, alpha: 0.2 })
    .roundRect(-CELL / 2, -25, 92, 48, 11)
    .fill(0xb9b4a8)
    .roundRect(-CELL / 2 + 2, -23, 88, 44, 9)
    .fill(0xf0ede6)
    .roundRect(-CELL / 2 - 2, -17, 24, 34, 6)
    .fill(DARK)
  const icon = drawIcon(id, colour, 36)
  icon.position.set(44, -1)
  const advice = createAdvice(wants)
  const cross = new Graphics()
    .moveTo(-5, -5)
    .lineTo(5, 5)
    .moveTo(5, -5)
    .lineTo(-5, 5)
    .stroke({ width: 4, color: 0xffffff, cap: "round" })
  cross.x = -9
  const tick = new Graphics()
    .moveTo(-6, 0)
    .lineTo(-2, 5)
    .lineTo(7, -6)
    .stroke({ width: 4, color: 0xffffff, cap: "round", join: "round" })
  tick.x = -8
  inlet.addChild(plate, icon, tick, cross)
  advice.bubble.position.x += inlet.x
  advice.bubble.position.y += inlet.y
  let filled = 0
  let gulp = 0
  return {
    inlet,
    bubble: advice.bubble,
    draw(factory: Factory, moment: Moment) {
      const { wrong } = factory.parts[part]
      const isDone = isPainted(factory, part)
      advice.draw(wrong, moment)
      cross.visible = wrong !== null && !isDone
      tick.visible = isDone
      // It swallows each blob of the right colour.
      if (factory.parts[part].filled > filled) gulp = 1
      filled = factory.parts[part].filled
      gulp = ease(gulp, 0, 0.12, moment)
      icon.scale.set(1 + gulp * 0.16)
    },
  }
}

export const createInlets = () => {
  const inlets = new Container()
  const all = PARTS.map((_, part) => createInlet(part))
  inlets.addChild(...all.map(({ inlet }) => inlet))
  inlets.addChild(...all.map(({ bubble }) => bubble))
  return {
    inlets,
    draw: (factory: Factory, moment: Moment) =>
      all.forEach((inlet) => inlet.draw(factory, moment)),
  }
}
