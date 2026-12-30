import { Graphics } from "pixi.js"
import type { Vector } from "@/src/sim/input"
import { CUES } from "../sim/course"
import type { State } from "../sim/rules"
import { drawBat } from "./bats"
import { mishapAt } from "./mishaps"
import { potColor, WEAK } from "./place"
import { clamp, jointBetween, mix, ramp, smooth } from "./shapes"

const HAT = 0xe8412f
const HAT_SHADE = 0xb3261f
const SKIN = 0xf6d3a8
const COAT = 0x2f6f63
const COAT_SHADE = 0x1f4d49
const LEGS = 0x1b2030
const BOOTS = 0x8a4b2a
const GOLD = 0xffcf3f
const GOLD_LIGHT = 0xfff3b8
const OUTLINE = 0x120d18

const JUMP_HEIGHT = 118
const IDLE_JUMP_HEIGHT = 58
/** How high the hat is, of someone who stands */
export const HAT_HEIGHT = 124
/** For how long they wear what was thrown at them. */
const POT_STEPS = 130

const add = (a: Vector, x: number, y: number): Vector => ({
  x: a.x + x,
  y: a.y + y,
})
const turn = (length: number, angle: number): Vector => ({
  x: Math.cos(angle) * length,
  y: Math.sin(angle) * length,
})

type Pose = Readonly<{
  hip: Vector
  /** Which way the body goes from the hip up: -π/2 is upright. */
  spine: number
  feet: readonly [Vector, Vector]
  hands: readonly [Vector, Vector]
  /** Which way the spoon points from the hand that holds it. */
  spoon: number
}>

const mixVectors = (a: Vector, b: Vector, share: number): Vector => ({
  x: mix(a.x, b.x, share),
  y: mix(a.y, b.y, share),
})
const mixPoses = (a: Pose, b: Pose, share: number): Pose => ({
  hip: mixVectors(a.hip, b.hip, share),
  spine: mix(a.spine, b.spine, share),
  feet: [
    mixVectors(a.feet[0], b.feet[0], share),
    mixVectors(a.feet[1], b.feet[1], share),
  ],
  hands: [
    mixVectors(a.hands[0], b.hands[0], share),
    mixVectors(a.hands[1], b.hands[1], share),
  ],
  spoon: mix(a.spoon, b.spoon, share),
})

/** Sneaking at first, with high knees, and running for their life at the end. */
const runPose = (stride: number, hurry: number): Pose => {
  const footAt = (phase: number): Vector => {
    const turned = phase - Math.floor(phase)
    const length = mix(26, 44, hurry)
    if (turned < 0.5) {
      // On the ground, it goes back as fast as the ground does.
      return { x: length * (1 - 4 * turned), y: 0 }
    }
    const share = (turned - 0.5) * 2
    const lift = mix(34, 40, hurry) * Math.sin(Math.PI * share ** 0.8)
    return { x: mix(-length, length, smooth(share)), y: -lift }
  }
  const bounce = Math.abs(Math.sin(2 * Math.PI * stride))
  const swing = Math.sin(2 * Math.PI * stride)
  const hip = { x: 0, y: mix(-38, -42, hurry) - bounce * mix(5, 9, hurry) }
  const spine = -Math.PI / 2 + mix(0.42, 0.5, hurry)
  return {
    hip,
    spine,
    feet: [footAt(stride), footAt(stride + 0.5)],
    hands: [
      add(hip, mix(26, 16 + 22 * swing, hurry), mix(-30, -20, hurry)),
      add(hip, mix(6, -6 - 10 * swing, hurry), mix(-34, -30, hurry)),
    ],
    spoon: mix(-2.45, -2.75, hurry) + 0.07 * bounce,
  }
}

const jumpPose = (share: number): Pose => {
  const hip = { x: 0, y: -46 }
  const reach = Math.sin(Math.PI * share)
  return {
    hip,
    spine: -Math.PI / 2 + mix(0.1, 0.35, share),
    feet: [
      { x: mix(26, 40, share), y: mix(-36, -4, share ** 2) - 12 * reach },
      { x: mix(-42, 12, share), y: mix(8, -10, share) - 24 * reach },
    ],
    hands: [add(hip, 32, -20 - 6 * reach), add(hip, -30, -40 - 14 * reach)],
    spoon: mix(-2.95, -2.7, share),
  }
}

const SLIDE_POSE: Pose = {
  hip: { x: -6, y: -13 },
  spine: -Math.PI + 0.42,
  feet: [
    { x: 44, y: -8 },
    { x: 36, y: -2 },
  ],
  hands: [
    { x: -26, y: -8 },
    { x: 8, y: -28 },
  ],
  spoon: -3.05,
}

/** Arms and legs all over the place */
const flailPose = (pose: Pose, time: number): Pose => {
  const wave = (turn: number, reach: number) => ({
    x: 24 + 8 * Math.cos(time * 0.55 + turn),
    y: -58 + reach * Math.sin(time * 0.55 + turn),
  })
  const [front, back] = [wave(0, 20), wave(2.6, 20)]
  return {
    ...pose,
    hands: [
      add(pose.hip, front.x, front.y),
      add(pose.hip, -back.x - 4, back.y),
    ],
    spoon: -1.1 + 0.5 * Math.sin(time * 0.55),
  }
}

/** They got away, and hold it up for all to see. */
const cheerPose = (beat: number): Pose => {
  const hop = Math.abs(Math.sin(beat * Math.PI))
  const hip = { x: 0, y: -42 }
  return {
    hip,
    spine: -Math.PI / 2 + 0.08 * Math.sin(beat * Math.PI),
    feet: [
      { x: 13 + 5 * hop, y: -4 * hop },
      { x: -13 - 5 * hop, y: 0 },
    ],
    hands: [add(hip, 24, -62), add(hip, -28, -58)],
    spoon: -1.35 + 0.25 * Math.sin(beat * Math.PI),
  }
}

const strikePose = (pose: Pose, share: number): Pose => {
  // It is already past the front as soon as it can be seen: it answers at once.
  const angle = mix(-0.95, 1.15, 1 - (1 - share) ** 3)
  const shoulder = add(pose.hip, 14, -30)
  const hand = add(shoulder, turn(24, angle).x, turn(24, angle).y)
  return {
    ...pose,
    spine: pose.spine + 0.22,
    hands: [hand, add(hand, -8, 6)],
    spoon: angle,
  }
}

/** How they are to be seen once they are caught. */
const POSES = {
  /** On the ground, with stars before their eyes */
  sits: (time: number): Pose => ({
    hip: { x: -8, y: -14 },
    spine: -Math.PI / 2 - 0.12 + 0.09 * Math.sin(time * 0.12),
    feet: [
      { x: 40, y: -2 },
      { x: 34, y: -1 },
    ],
    hands: [
      { x: 14, y: -34 },
      { x: 12, y: -24 },
    ],
    spoon: -Math.PI / 2,
  }),
  /** By both hands, with legs that would rather be somewhere else */
  hangs: (time: number): Pose => ({
    hip: { x: 0, y: -46 },
    spine: -Math.PI / 2,
    feet: [
      { x: 14 + 12 * Math.sin(time * 0.45), y: 2 - 9 * Math.sin(time * 0.45) },
      { x: -8 - 12 * Math.sin(time * 0.45), y: 2 + 9 * Math.sin(time * 0.45) },
    ],
    hands: [
      { x: 5, y: -114 },
      { x: 3, y: -104 },
    ],
    spoon: -Math.PI / 2,
  }),
  /** By the hat, with nothing under their feet */
  dangles: (time: number): Pose => ({
    hip: { x: 0, y: -42 },
    spine: -Math.PI / 2 + 0.06,
    feet: [
      { x: 13 + 10 * Math.sin(time * 0.3), y: 1 - 6 * Math.sin(time * 0.3) },
      { x: -9 - 10 * Math.sin(time * 0.3), y: 1 + 6 * Math.sin(time * 0.3) },
    ],
    hands: [
      { x: 25, y: -58 },
      { x: -21, y: -50 },
    ],
    spoon: -2.3 + 0.1 * Math.sin(time * 0.3),
  }),
  tumbles: (time: number): Pose => flailPose(jumpPose(0.5), time),
  /** Look what else there was! */
  shows: (time: number): Pose => ({
    hip: { x: 0, y: -40 },
    spine: -Math.PI / 2 + 0.05,
    feet: [
      { x: 14, y: 0 },
      { x: -12, y: 0 },
    ],
    hands: [
      { x: 24, y: -98 - 3 * Math.abs(Math.sin(time * 0.2)) },
      { x: -16, y: -42 },
    ],
    spoon: -Math.PI / 2 + 0.12 * Math.sin(time * 0.2),
  }),
} as const

/** About which height each turns */
const MIDDLES: Readonly<Record<keyof typeof POSES, number>> = {
  sits: 0,
  hangs: -194,
  dangles: -HAT_HEIGHT,
  tumbles: -46,
  shows: 0,
}

type RunnerView = Readonly<{
  graphics: Graphics
  /** Where the end of the spoon was, when they were last drawn running */
  spoonEnd: () => Vector
  /** Draws them, and says how far above the ground they are. */
  draw: (
    state: State,
    time: number,
    stride: number,
    hurry: number,
    cheer?: Readonly<{ beat: number; share: number }>,
    glance?: number,
  ) => number
  /** Draws them in a scene, where nobody runs. */
  act: (
    pose: keyof typeof POSES,
    time: number,
    ways: Readonly<{
      x?: number
      height?: number
      spin?: number
      squash?: number
      isHurt?: boolean
    }>,
    things?: Partial<Things>,
  ) => void
}>

/** The spoon, from the hand that holds it. */
export const drawSpoon = (graphics: Graphics, hand: Vector, angle: number) => {
  const back = turn(-14, angle)
  const neck = turn(58, angle)
  const bowl = turn(74, angle)
  const from = add(hand, back.x, back.y)
  const to = add(hand, neck.x, neck.y)
  const middle = add(hand, bowl.x, bowl.y)
  const oval = (long: number, wide: number) => {
    const points: number[] = []
    for (let i = 0; i < 20; i += 1) {
      const along = turn(long * Math.cos((i / 10) * Math.PI), angle)
      const aside = turn(
        wide * Math.sin((i / 10) * Math.PI),
        angle + Math.PI / 2,
      )
      points.push(middle.x + along.x + aside.x, middle.y + along.y + aside.y)
    }
    return points
  }
  graphics
    .moveTo(from.x, from.y)
    .lineTo(to.x, to.y)
    .stroke({ width: 11, color: OUTLINE, cap: "round" })
    .poly(oval(23, 16))
    .fill(OUTLINE)
    .moveTo(from.x, from.y)
    .lineTo(to.x, to.y)
    .stroke({ width: 6, color: GOLD, cap: "round" })
    .poly(oval(20, 13))
    .fill(GOLD)
    .poly(oval(13, 7))
    .fill(GOLD_LIGHT)
}

/** They took more than one thing. */
const drawFork = (graphics: Graphics, hand: Vector, angle: number) => {
  const at = (along: number, aside: number): [number, number] => {
    const { x, y } = turn(along, angle)
    const out = turn(aside, angle + Math.PI / 2)
    return [hand.x + x + out.x, hand.y + y + out.y]
  }
  for (const [extra, color] of [
    [5, OUTLINE],
    [0, 0xdfe4f2],
  ]) {
    graphics
      .moveTo(...at(-10, 0))
      .lineTo(...at(34, 0))
      .moveTo(...at(56, -9))
      .lineTo(...at(38, -9))
      .lineTo(...at(34, 0))
      .lineTo(...at(38, 9))
      .lineTo(...at(56, 9))
      .moveTo(...at(36, 0))
      .lineTo(...at(56, 0))
      .stroke({ width: 5 + extra, color, cap: "round", join: "round" })
  }
}

/** What they wear and hold. */
type Things = Readonly<{
  holds: "spoon" | "fork" | "nothing"
  hasHat: boolean
  isGlad: boolean
}>
const ALL_THINGS: Things = { holds: "spoon", hasHat: true, isGlad: false }

/** A hat by itself, with its rim around `head`. */
export const drawHat = (
  graphics: Graphics,
  head: Vector,
  tilt: number,
  tip: Vector,
) => {
  const brim = turn(18, tilt + Math.PI / 2)
  const up = turn(20, tilt)
  const crown = add(head, up.x * 1.25, up.y * 1.25)
  const hat = () =>
    graphics
      .moveTo(head.x - brim.x * 1.05, head.y - brim.y * 1.05 - 4)
      .quadraticCurveTo(crown.x - 16, crown.y - 8, tip.x, tip.y)
      .quadraticCurveTo(
        crown.x + 14,
        crown.y - 16,
        head.x + brim.x * 1.05,
        head.y + brim.y * 1.05 - 4,
      )
      .closePath()
  hat().fill(HAT).stroke({ width: 4, color: OUTLINE, join: "round" })
  graphics
    .moveTo(head.x - brim.x * 1.1, head.y - brim.y * 1.1 - 4)
    .lineTo(head.x + brim.x * 1.15, head.y + brim.y * 1.15 - 4)
    .stroke({ width: 10, color: OUTLINE, cap: "round" })
    .moveTo(head.x - brim.x * 1.1, head.y - brim.y * 1.1 - 4)
    .lineTo(head.x + brim.x * 1.15, head.y + brim.y * 1.15 - 4)
    .stroke({ width: 6, color: HAT_SHADE, cap: "round" })
  graphics.circle(tip.x, tip.y, 7).fill(OUTLINE).circle(tip.x, tip.y, 5)
  graphics.fill(0xfff6e0)
}

type Leap = Readonly<{ from: number; until: number; isIdle: boolean }>
/** How high above the ground a jump takes them, at a time while it lasts */
export const jumpHeightAt = ({ from, until, isIdle }: Leap, time: number) => {
  const share = clamp((time - from) / (until - from))
  const long = Math.min(1.5, (until - from) / 60)
  // While all is seen from near, a leap mustn't take them out of the picture.
  const wide = 1 + 2 * Math.max(0, long - 1) ** 2
  const highest = isIdle ? IDLE_JUMP_HEIGHT : JUMP_HEIGHT * wide
  return highest * 4 * share * (1 - share)
}

export const createRunner = (): RunnerView => {
  const graphics = new Graphics()
  /** The tip of the hat lags behind. */
  let tip: Vector = { x: -40, y: -110 }
  let lastTime = 0

  const limb = (
    from: Vector,
    joint: Vector,
    to: Vector,
    width: number,
    color: number,
  ) => {
    for (const [extra, shade] of [
      [5, OUTLINE],
      [0, color],
    ]) {
      graphics
        .moveTo(from.x, from.y)
        .lineTo(joint.x, joint.y)
        .lineTo(to.x, to.y)
        .stroke({
          width: width + extra,
          color: shade,
          cap: "round",
          join: "round",
        })
    }
  }
  const boot = (foot: Vector, lift: number) => {
    const toe = add(foot, 15, -4 + lift)
    graphics
      .moveTo(foot.x - 3, foot.y - 6)
      .lineTo(toe.x, toe.y - 2)
      .stroke({ width: 15, color: OUTLINE, cap: "round" })
      .moveTo(foot.x - 3, foot.y - 6)
      .lineTo(toe.x, toe.y - 2)
      .stroke({ width: 10, color: BOOTS, cap: "round" })
  }
  const drawPose = (
    pose: Pose,
    time: number,
    isHurt: boolean,
    things = ALL_THINGS,
    /** How far they look back, from 0 to 1 */
    glance = 0,
  ) => {
    const facing = 1 - 2 * glance
    const { hip, spine, feet, hands, spoon } = pose
    const chest = add(hip, turn(30, spine).x, turn(30, spine).y)
    const neck = add(hip, turn(38, spine).x, turn(38, spine).y)
    // The head stays more upright than the body.
    const tilt = mix(spine, -Math.PI / 2, 0.55)
    const head = add(neck, turn(15, tilt).x + 3, turn(15, tilt).y)

    const leg = (foot: Vector, color: number) => {
      const ankle = add(foot, 0, -8)
      limb(hip, jointBetween(hip, ankle, 24, 24, -1), ankle, 9, color)
      boot(foot, 0)
    }
    const arm = (hand: Vector, color: number) => {
      limb(chest, jointBetween(chest, hand, 20, 20, 1), hand, 8, color)
      graphics.circle(hand.x, hand.y, 7).fill(OUTLINE)
      graphics.circle(hand.x, hand.y, 5).fill(SKIN)
    }

    leg(feet[1], LEGS)
    arm(hands[1], COAT_SHADE)
    if (things.holds === "spoon") drawSpoon(graphics, hands[0], spoon)
    leg(feet[0], LEGS)

    // A coat that flares out below the belt
    const side = spine + Math.PI / 2
    const at = (up: number, out: number): readonly number[] => {
      const along = turn(up, spine)
      const aside = turn(out, side)
      return [hip.x + along.x + aside.x, hip.y + along.y + aside.y]
    }
    const coat = [
      ...at(-14, -19),
      ...at(-15, 15),
      ...at(8, 15),
      ...at(34, 12),
      ...at(38, 0),
      ...at(34, -12),
      ...at(8, -14),
    ]
    graphics
      .poly(coat)
      .fill(COAT)
      .stroke({ width: 5, color: OUTLINE, join: "round", alignment: 0 })
      .poly([...at(2, -15), ...at(2, 15), ...at(8, 15), ...at(8, -14)])
      .fill(GOLD)

    // The hat: its tip hangs behind, and swings
    const rest = add(head, -34, -30)
    // It may also be going back.
    const passed = clamp(Math.abs(time - lastTime), 0, 6)
    tip = mixVectors(tip, rest, 1 - 0.86 ** passed)
    lastTime = time
    graphics.circle(head.x, head.y, 18).fill(OUTLINE)
    graphics.circle(head.x, head.y, 15.5).fill(SKIN)
    if (things.hasHat) drawHat(graphics, head, tilt, tip)
    else {
      // Three hairs
      for (const lean of [-0.7, -0.1, 0.5]) {
        graphics
          .moveTo(head.x - 3, head.y - 15)
          .quadraticCurveTo(
            head.x + 6 * lean,
            head.y - 24,
            head.x + 16 * lean,
            head.y - 27,
          )
      }
      graphics.stroke({ width: 3, color: OUTLINE, cap: "round" })
    }
    // A big nose, and an eye that says how it is going
    graphics
      .ellipse(head.x + 17 * facing, head.y + 6, 9.5, 7.5)
      .fill(OUTLINE)
      .ellipse(head.x + 17 * facing, head.y + 6, 7.5, 5.5)
      .fill(0xf0a183)
    if (isHurt) {
      graphics
        .moveTo(head.x + 3, head.y - 1)
        .lineTo(head.x + 10, head.y + 5)
        .moveTo(head.x + 10, head.y - 1)
        .lineTo(head.x + 3, head.y + 5)
        .stroke({ width: 2.5, color: OUTLINE, cap: "round" })
    } else {
      graphics
        .circle(head.x + 7 * facing, head.y, 5 + glance)
        .fill(0xffffff)
        .circle(head.x + 8.5 * facing, head.y, 2.6)
        .fill(OUTLINE)
    }

    if (things.isGlad) {
      graphics
        .moveTo(head.x + 2, head.y + 11)
        .quadraticCurveTo(head.x + 10, head.y + 18, head.x + 17, head.y + 12)
        .stroke({ width: 3, color: OUTLINE, cap: "round" })
    }
    if (things.holds === "fork") drawFork(graphics, hands[0], spoon)
    arm(hands[0], COAT)
    return head
  }

  /** They wear it like a helmet, and look out through the crack. */
  const drawPot = (head: Vector, color: number, worn: number) => {
    // It wobbles when it lands, and jumps off in the end.
    const off = ramp(worn, 0.9, 1)
    const angle = 0.3 * Math.sin(worn * 40) * Math.exp(-worn * 7) + 0.12 - off
    const at = (x: number, y: number): [number, number] => [
      head.x + 2 + x * Math.cos(angle) - y * Math.sin(angle),
      head.y - 6 - 70 * off + x * Math.sin(angle) + y * Math.cos(angle),
    ]
    graphics
      .moveTo(...at(-25, 17))
      .bezierCurveTo(...at(-40, -34), ...at(40, -34), ...at(25, 17))
      .closePath()
      .fill(color)
      .stroke({ width: 4.5, color: OUTLINE, join: "round" })
      .moveTo(...at(-28, 17))
      .lineTo(...at(28, 17))
      .stroke({ width: 13, color: OUTLINE, cap: "round" })
      .moveTo(...at(-28, 17))
      .lineTo(...at(28, 17))
      .stroke({ width: 6, color, cap: "round" })
      .moveTo(...at(-27, -9))
      .lineTo(...at(-13, -15))
      .lineTo(...at(0, -9))
      .lineTo(...at(13, -15))
      .lineTo(...at(27, -9))
      .stroke({ width: 3, color: WEAK, join: "round" })
      .ellipse(...at(12, 3), 11, 7)
      .fill(OUTLINE)
      .circle(...at(13, 3), 4)
      .fill(0xffffff)
      .circle(...at(15 + Math.sin(worn * 30), 3), 2)
      .fill(OUTLINE)
  }

  /** What the eye sees of a spoon that is swung as fast as this. */
  const drawSweep = ({ hands }: Pose, share: number) => {
    const middle = { x: hands[0].x - 16, y: hands[0].y + 2 }
    const from = -2.1 + 1.9 * share
    const to = mix(-0.6, 1.2, 1 - (1 - share) ** 3)
    const points: number[] = []
    for (let i = 0; i <= 12; i += 1) {
      const out = turn(92, mix(from, to, i / 12))
      points.push(middle.x + out.x, middle.y + out.y)
    }
    for (let i = 12; i >= 0; i -= 1) {
      const out = turn(92 - 46 * (i / 12), mix(from, to, i / 12))
      points.push(middle.x + out.x, middle.y + out.y)
    }
    graphics.poly(points).fill({ color: GOLD_LIGHT, alpha: 0.85 * (1 - share) })
  }

  let spoonEnd: Vector = { x: 0, y: 0 }
  /** The color of a pot on their head */
  let pot: number | null = null
  /** Since when they do something else than to run, and when they last did */
  let actsFrom = 0
  let actedAt = -Infinity

  return {
    graphics,
    spoonEnd: () => spoonEnd,
    draw(state, time, stride, hurry, cheer, glance = 0) {
      const { body, flair, dodges } = state
      graphics.clear()
      pot = null
      graphics.visible = true
      let pose = runPose(stride, hurry)
      let height = 0
      let spin = 0
      let squash = 0
      let aside = 0
      if (cheer) {
        pose = mixPoses(pose, cheerPose(cheer.beat), cheer.share)
        height = 34 * cheer.share * Math.abs(Math.sin(cheer.beat * Math.PI))
      }

      if (body && time < body.until + 7) {
        const share = clamp((time - body.from) / (body.until - body.from))
        const after = ramp(time, body.until, body.until + 7)
        if (body.action === "jump") {
          height = jumpHeightAt({ ...body, isIdle: body.cue === null }, time)
          squash = share < 1 ? -0.1 * Math.cos(Math.PI * share) ** 2 : 0
          if (after > 0) squash = 0.24 * Math.sin(Math.PI * after)
          pose = mixPoses(jumpPose(share), pose, after)
        } else {
          const into = ramp(time, body.from - 1, body.from + 3)
          pose = mixPoses(pose, SLIDE_POSE, into * (1 - after))
        }
      }
      if (flair && time < flair.until) {
        const share = clamp((time - flair.from) / (flair.until - flair.from))
        if (flair.action === "strike") {
          pose = strikePose(pose, share)
          if (share < 0.7) drawSweep(pose, share / 0.7)
        } else spin = 2 * Math.PI * smooth(share)
      }

      const hit = dodges.at(-1)
      const isBusy = body && hit && body.cue !== null && body.from > hit.at
      const hurtBy = hit?.isHit ? CUES[hit.cue] : null
      const mishap =
        hit && hurtBy && !isBusy ? mishapAt(hurtBy, hit.at, time) : null
      if (mishap) {
        height += mishap.height ?? 0
        aside = mishap.aside ?? 0
        spin = mishap.spin ?? 0
        squash = mishap.squash ?? squash
        pose = mixPoses(pose, jumpPose(0.5), mishap.tumbles ?? 0)
        pose = mixPoses(pose, flailPose(pose, time), mishap.flails ?? 0)
        graphics.visible = !mishap.isGone
      }

      const head = drawPose(
        pose,
        time,
        mishap !== null,
        ALL_THINGS,
        mishap ? 0 : glance,
      )
      if (squash > 0.4) {
        // Flat as they are, their eyes still stick out at the top.
        const [wide, high] = [1 / (1 + squash * 0.7), 1 / (1 - squash)]
        const y = head.y - 14 - 11 * high
        const isBlinking = time % 26 < 4
        for (const side of [-1, 1]) {
          const x = head.x + 4 + side * 11 * wide
          graphics
            .ellipse(x, y, 12 * wide, 12 * high)
            .fill(OUTLINE)
            .ellipse(x, y, 9.5 * wide, (isBlinking ? 2 : 9.5) * high)
            .fill(0xffffff)
            .ellipse(x + 2 * wide, y, 4 * wide, (isBlinking ? 1 : 4) * high)
            .fill(OUTLINE)
        }
      }
      if (hit && hurtBy?.kind === "bats" && mishap) {
        for (let i = 0; i < 3; i += 1) {
          const around = time * 0.13 + (i / 3) * 2 * Math.PI
          drawBat(
            graphics,
            head.x + 40 * Math.cos(around),
            head.y - 8 + 15 * Math.sin(around * 1.7),
            13,
            Math.sin(time * 0.9 + i),
            0x5a3a78,
          )
        }
      }
      if (hit && hurtBy?.kind === "pot") {
        const worn = ramp(time, hit.at + 4, hit.at + POT_STEPS)
        if (worn > 0 && worn < 1) {
          pot = potColor(hit.cue)
          drawPot(head, pot, worn)
        }
      }
      graphics.pivot.set(0, spin === 0 ? 0 : -46)
      graphics.rotation = spin
      graphics.scale.set(
        (1 + squash * 0.7) * (1 - (mishap?.thin ?? 0)),
        1 - squash + 0.12 * (mishap?.thin ?? 0),
      )
      graphics.x = aside
      graphics.y = -height + (spin === 0 ? 0 : -46)
      const end = turn(95, pose.spoon)
      spoonEnd = add(pose.hands[0], end.x, end.y - height)
      return height
    },
    act(pose, time, { isHurt = false, ...ways }, things) {
      graphics.clear()
      graphics.visible = true
      const { x = 0, height = 0, spin = 0, squash = 0 } = ways
      const all = { ...ALL_THINGS, ...things }
      const head = drawPose(POSES[pose](time), time, isHurt, all)
      // Whatever they still had on their head jumps off first.
      if (time < actedAt || time > actedAt + 6) actsFrom = time
      actedAt = time
      const pops = ramp(time, actsFrom, actsFrom + 12)
      if (pot !== null && pops < 1) drawPot(head, pot, 0.9 + 0.1 * pops)
      // Who hangs turns about the end of what they hang on.
      const middle = MIDDLES[pose]
      graphics.pivot.set(0, middle)
      graphics.rotation = spin
      graphics.scale.set(1 + squash * 0.7, 1 - squash)
      graphics.position.set(x, middle - height)
    },
  }
}
