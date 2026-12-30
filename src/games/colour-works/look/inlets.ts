import { Container, Graphics } from "pixi.js"
import { lackOf, type Colour } from "../sim/colour"
import { isPainted, type Factory } from "../sim/factory"
import { CELL, centreOf, inletOf } from "../sim/ground"
import { PARTS } from "../sim/picture"
import { blobLook } from "./belts"
import { ease, type Moment } from "./moment"
import { paintOf } from "./paint"
import { drawIcon } from "./picture"
import { createWords } from "./words"

const DARK = 0x33343a
/** Between two things in a bubble. */
const SPACE = 7

/** How long a player is left to see for themselves what is missing. */
const THINK_SECONDS = 7

/**
 * Comes out over an inlet that got a wrong colour. It holds that against the one
 * that is wanted, and tells only later what it lacks.
 */
const createAdvice = (wants: Colour) => {
  const bubble = new Container()
  const back = new Graphics()
  const got = new Graphics(blobLook)
  const goal = new Graphics(blobLook)
  goal.tint = paintOf(wants)
  const drops = [0, 1].map(() => new Graphics(blobLook))
  const row = new Container()
  let out = 0

  /** Sets what is in the row one after another, and the bubble around it. */
  const arrange = (wrong: Colour, isTold: boolean) => {
    const lacks = isTold ? lackOf(wrong, wants) : []
    words.text = isTold ? "needs more" : "is not"
    goal.visible = !isTold
    got.tint = paintOf(wrong)
    drops.forEach((drop, i) => {
      drop.visible = i < lacks.length
      if (i < lacks.length) drop.tint = paintOf(lacks[i])
    })
    let width = -SPACE
    for (const item of row.children.filter(({ visible }) => visible)) {
      item.x = width + SPACE + item.width / 2
      width += SPACE + item.width
    }
    row.x = -width / 2
    back
      .clear()
      .roundRect(-width / 2 - 10, -16, width + 20, 32, 16)
      .poly([-6, 15, 6, 15, 0, 23])
      .fill(DARK)
  }
  const words = createWords("", 16, () => shown && arrange(shown, isTold))
  row.addChild(got, words, goal, ...drops)
  bubble.addChild(back, row)
  bubble.position.set(8, -36)
  let shown: Colour | null = null
  let since = 0
  let isTold = false
  return {
    bubble,
    draw(wrong: Colour | null, moment: Moment) {
      out = ease(out, wrong ? 1 : 0, 0.15, moment)
      bubble.visible = out > 0.02
      bubble.scale.set(out)
      // Each blob is a new object, but the same paint is no new try.
      const isNew = wrong && (!shown || paintOf(wrong) !== paintOf(shown))
      if (isNew) since = moment.seconds
      const isLate = moment.seconds - since > THINK_SECONDS
      if (wrong && (isNew || isLate !== isTold)) arrange(wrong, isLate)
      shown = wrong
      isTold = isLate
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
  const icon = drawIcon(id, colour, 32)
  icon.position.set(50, -1)
  const blob = new Graphics(blobLook)
  blob.tint = colour
  blob.position.set(17, -1)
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
  inlet.addChild(plate, blob, icon, tick, cross)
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
