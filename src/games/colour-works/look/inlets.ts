import { Container, Graphics } from "pixi.js"
import { isClose, lackOf, spareIn, type Colour } from "../sim/colour"
import { isPainted, type Factory } from "../sim/factory"
import { CELL, centreOf, inletOf } from "../sim/ground"
import { PARTS } from "../sim/picture"
import { blobLook } from "./belts"
import { sourceOf } from "./advice"
import { createMarked } from "./marked"
import { ease, type Moment } from "./moment"
import { paintOf } from "./paint"
import { drawIcon } from "./picture"
import { isWrongComing } from "./splats"
import { createWords } from "./words"

const DARK = 0x33343a
/** Where what is in a bubble begins. */
const LEFT = -14
/** Between two things in a bubble. */
const SPACE = 7

/** How high a gauge gets at most before its part is done. */
const NOT_QUITE = 0.85

/** How long a bubble stays when no more of the wrong colour comes. */
const STAY_SECONDS = 7
/** How long a player can look at a new mix before being told what it lacks. */
const LOOK_SECONDS = 3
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
 * What an inlet has to say: the two colours, for the player to compare, then what
 * is missing, or that paints come in turns, or that all is well by now.
 */
type Answer = "look" | "lacks" | "mixed" | "right"

/** Two halves of a circle, of what came and what was wanted. */
const createHalves = (wants: Colour) => {
  const halves = new Container()
  const half = (from: number) =>
    new Graphics().arc(0, 0, 11, from, from + Math.PI).fill(0xffffff)
  const [left, right] = [half(Math.PI / 2), half(-Math.PI / 2)]
  right.tint = paintOf(wants)
  const rim = new Graphics().circle(0, 0, 13.5).fill(0xf0ede6)
  halves.addChild(rim, left, right)
  return { halves, show: (got: Colour) => (left.tint = paintOf(got)) }
}

/** Comes out over an inlet that got a wrong colour, and tells what it lacks. */
const createAdvice = (wants: Colour) => {
  const bubble = new Container()
  const back = new Graphics()
  const got = createMarked()
  const { halves, show } = createHalves(wants)
  const drops = [0, 1].map(createMarked)
  const row = new Container()
  let out = 0
  /** The paints that it asked for more of last. */
  let asked: readonly Colour[] = []

  /** Sets what is in the row one after another, and the bubble around it. */
  const arrange = (wrong: Colour) => {
    const lacks = lackOf(wrong, wants)
    // It has more now than it lacked before: more of something else would only
    // send the player back and forth.
    const spare = spareIn(wrong, wants).filter((paint) => asked.includes(paint))
    const isOver = spare.length > 0
    if (!isOver) asked = lacks
    const isTold = answer === "lacks"
    const told = isTold ? (isOver ? spare : lacks) : []
    got.look.visible = isTold
    halves.visible = answer === "look"
    const isAlmost = isNear(wrong, wants)
    words.text = {
      look: isAlmost ? "almost" : "not yet",
      lacks: `${isOver ? "has" : "needs"} ${isAlmost ? "a bit " : ""}${isOver ? "too much" : "more"}`,
      mixed: "mix these paints first",
      right: "the right one is coming",
    }[answer]
    got.show(wrong)
    show(wrong)
    drops.forEach((drop, i) => {
      drop.look.visible = i < told.length
      if (i < told.length) drop.show(told[i])
    })
    let width = -SPACE
    for (const item of row.children.filter(({ visible }) => visible)) {
      item.x = width + SPACE + item.width / 2
      width += SPACE + item.width
    }
    // Out over the picture: to the left are the belts that are to be mended.
    row.x = LEFT
    back
      .clear()
      .roundRect(LEFT - 10, -16, width + 20, 32, 16)
      .poly([-6, 15, 6, 15, 0, 23])
      .fill(DARK)
  }
  const words = createWords("", 16, () => shown && arrange(shown))
  row.addChild(halves, got.look, words, ...drops.map(({ look }) => look))
  bubble.addChild(back, row)
  bubble.position.set(8, -36)
  let shown: Colour | null = null
  let cameAt = 0
  /** When the colour that came last changed. */
  let flips: readonly number[] = []
  let answer: Answer = "look"
  let triedAt = 0
  return {
    bubble,
    draw(
      wrong: Colour | null,
      isMore: boolean,
      /** Whether what is still to come is right, behind the last of the wrong. */
      isRight: boolean,
      moment: Moment,
    ) {
      if (isMore || wrong !== shown) cameAt = moment.seconds
      const isFresh = moment.seconds - cameAt < STAY_SECONDS
      out = ease(
        out,
        (wrong || answer === "mixed") && isFresh ? 1 : 0,
        0.15,
        moment,
      )
      bubble.visible = out > 0.02
      bubble.scale.set(out)
      // Each blob is a new object, but the same paint is no new try.
      const isNew = wrong && (!shown || paintOf(wrong) !== paintOf(shown))
      const hasFlipped = isNew || (!wrong && shown !== null)
      flips = [...flips, ...(hasFlipped ? [moment.seconds] : [])].filter(
        (flip) => moment.seconds - flip < FLIP_SECONDS,
      )
      if (isNew) triedAt = moment.seconds
      const before = answer
      if (isRight) answer = "right"
      else if (flips.length >= FLIPS) answer = "mixed"
      else if (moment.seconds - triedAt < LOOK_SECONDS) answer = "look"
      else answer = "lacks"
      if (wrong && (isNew || answer !== before)) {
        // A new try gets a new answer, that is seen to be new.
        if (answer !== "mixed") out = Math.min(out, 0.3)
        arrange(wrong)
      }
      shown = wrong
    },
  }
}

/** Which mixer makes the colour of a part that nothing leads to yet. */
export const makerOf = ({ things, parts }: Factory, part: number): number => {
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
  let isRight = false
  return {
    inlet,
    bubble: advice.bubble,
    match: match.match,
    draw(factory: Factory, moment: Moment) {
      const { wrong, paint } = factory.parts[part]
      const isDone = isPainted(factory, part)
      level = ease(level, factory.parts[part].filled / amount, 0.12, moment)
      // Full means done, not nearly.
      gauge.scale.y = isDone ? level : level * NOT_QUITE
      gauge.tint = paintOf(paint)
      match.draw(factory, moment)
      const source = sourceOf(factory.things, inletOf(part), "left")
      const maker = source === null ? null : factory.things[source]
      // Between two mixes a mixer is empty.
      if (maker?.kind !== "mixer") isRight = false
      else if (maker.colour) isRight = isClose(maker.colour, wants)
      advice.draw(
        wrong,
        isRight || isWrongComing(factory, part),
        isRight,
        moment,
      )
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
