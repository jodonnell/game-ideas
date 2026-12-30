import { Container, Graphics } from "pixi.js"
import { isClose, lackOf, type Colour } from "../sim/colour"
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
const THINK_SECONDS = 2
/** How long a bubble stays when no more of the wrong colour comes. */
const STAY_SECONDS = 4
/** Colours that are off by less are hard to tell apart by eye. */
const NEAR = 0.2

/** So many changes of colour in so many seconds are no new tries. */
const FLIPS = 3
const FLIP_SECONDS = 4

const isNear = (a: Colour, b: Colour) =>
  Math.abs(a.red - b.red) < NEAR &&
  Math.abs(a.yellow - b.yellow) < NEAR &&
  Math.abs(a.blue - b.blue) < NEAR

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
    const lacks = isTold && !isMixed ? lackOf(wrong, wants) : []
    got.visible = !isMixed
    words.text = isMixed
      ? "two colours at once"
      : !isTold
        ? "is not"
        : isNear(wrong, wants)
          ? "needs a bit more"
          : "needs more"
    goal.visible = !isTold && !isMixed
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
  let cameAt = 0
  let isTold = false
  /** When the colour that came last changed. */
  let flips: readonly number[] = []
  let isMixed = false
  return {
    bubble,
    draw(wrong: Colour | null, isComing: boolean, moment: Moment) {
      if (isComing || wrong !== shown) cameAt = moment.seconds
      const isFresh = moment.seconds - cameAt < STAY_SECONDS
      out = ease(out, (wrong || isMixed) && isFresh ? 1 : 0, 0.15, moment)
      bubble.visible = out > 0.02
      bubble.scale.set(out)
      // Each blob is a new object, but the same paint is no new try.
      const isNew = wrong && (!shown || paintOf(wrong) !== paintOf(shown))
      if (isNew) since = moment.seconds
      const hasFlipped = isNew || (!wrong && shown !== null)
      flips = [...flips, ...(hasFlipped ? [moment.seconds] : [])].filter(
        (flip) => moment.seconds - flip < FLIP_SECONDS,
      )
      const wasMixed = isMixed
      isMixed = flips.length >= FLIPS
      const isLate =
        wrong !== null &&
        (isNear(wrong, wants) || moment.seconds - since > THINK_SECONDS)
      if (wrong && (isNew || isLate !== isTold || isMixed !== wasMixed))
        arrange(wrong, isLate)
      shown = wrong
      isTold = isLate
    },
  }
}

/** Which mixer makes the colour of a part that nothing leads to yet. */
const makerOf = ({ things, parts }: Factory, part: number): number => {
  const isWaiting = parts[part].filled === 0 && !things[inletOf(part) - 1]
  if (!isWaiting) return -1
  return things.findIndex(
    (thing) =>
      thing?.kind === "mixer" &&
      thing.colour &&
      isClose(thing.colour, PARTS[part].wants),
  )
}

/** Rings that go out from a part and from the mixer that makes its colour. */
const createMatch = (part: number) => {
  const match = new Container()
  const rings = [0, 1].map(() =>
    new Graphics()
      .circle(0, 0, 20)
      .stroke({ width: 7, color: DARK })
      .circle(0, 0, 20)
      .stroke({ width: 4, color: paintOf(PARTS[part].wants) }),
  )
  match.addChild(...rings)
  const { x, y } = centreOf(inletOf(part))
  rings[0].position.set(x + 17, y - 1)
  let shown = 0
  return {
    match,
    draw(factory: Factory, moment: Moment) {
      const maker = makerOf(factory, part)
      shown = ease(shown, maker < 0 ? 0 : 1, 0.1, moment)
      match.visible = shown > 0.02
      if (maker >= 0) rings[1].position.copyFrom(centreOf(maker))
      const beat = (moment.seconds * 0.8) % 1
      rings.forEach((ring, i) => {
        ring.scale.set((i === 0 ? 0.6 : 1.1) + beat * 0.7)
        ring.alpha = shown * (1 - beat)
      })
    },
  }
}

const createInlet = (part: number) => {
  const { id, wants, amount } = PARTS[part]
  const colour = paintOf(wants)
  const inlet = new Container()
  inlet.position.copyFrom(centreOf(inletOf(part)))
  const plate = new Graphics()
    .roundRect(-CELL / 2, -19, 92, 42, 11)
    .fill({ color: 0x000000, alpha: 0.2 })
    .roundRect(-CELL / 2, -22, 92, 42, 11)
    .fill(0xb9b4a8)
    .roundRect(-CELL / 2 + 2, -20, 88, 38, 9)
    .fill(0xf0ede6)
    .roundRect(-CELL / 2 - 2, -18, 24, 34, 6)
    .fill(DARK)
  const icon = drawIcon(id, colour, 32)
  icon.position.set(50, -1)
  const blob = new Graphics(blobLook)
  blob.tint = colour
  blob.position.set(17, -1)
  const advice = createAdvice(wants)
  /** It fills up with the part. */
  const gauge = new Graphics().rect(0, -30, 20, 30).fill(0xffffff)
  gauge.position.set(-20, 14)
  let level = 0
  const cross = new Graphics()
    .moveTo(-5, -5)
    .lineTo(5, 5)
    .moveTo(5, -5)
    .lineTo(-5, 5)
    .stroke({ width: 4, color: 0xffffff, cap: "round" })
  cross.position.set(-10, -1)
  const tick = new Graphics()
    .moveTo(-6, 0)
    .lineTo(-2, 5)
    .lineTo(7, -6)
    .stroke({ width: 4, color: 0xffffff, cap: "round", join: "round" })
  tick.position.set(-10, -1)
  inlet.addChild(plate, gauge, blob, icon, tick, cross)
  advice.bubble.position.x += inlet.x
  advice.bubble.position.y += inlet.y
  const match = createMatch(part)
  let filled = 0
  let gulp = 0
  return {
    inlet,
    bubble: advice.bubble,
    match: match.match,
    draw(factory: Factory, moment: Moment) {
      const { wrong, paint } = factory.parts[part]
      level = ease(level, factory.parts[part].filled / amount, 0.12, moment)
      gauge.scale.y = level
      gauge.tint = paintOf(paint)
      const isDone = isPainted(factory, part)
      const before = factory.things[inletOf(part) - 1]
      const isComing =
        before?.kind === "belt" &&
        before.lanes.some(({ blobs }) => blobs.length > 0)
      match.draw(factory, moment)
      advice.draw(wrong, isComing, moment)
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
  inlets.addChild(...all.map(({ match }) => match))
  inlets.addChild(...all.map(({ bubble }) => bubble))
  return {
    inlets,
    draw: (factory: Factory, moment: Moment) =>
      all.forEach((inlet) => inlet.draw(factory, moment)),
  }
}
