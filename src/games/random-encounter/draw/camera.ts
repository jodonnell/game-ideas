import type { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import { AFTERWARDS, type State } from "../sim/rules"
import { LAST_FIGHT } from "../sim/fights"

/** The fighters are shown this much larger than the rules count. */
const NEAR = 1.5
/** And up to this much, while all of them are close together. */
const NEARER = 1.85
/** How much is seen around them, both sides together. */
const AROUND = 420
/** How far above the floor the middle of the picture is */
const ABOVE = 240
/** How long the way into the next battle takes. */
export const INTO = 36
const BANDS = 6
/** How far a slash leans */
const SLANT = 110
const OPENING = 22

/** What is at the edge of the picture when all are at the wall. */
export const EDGE = 140

type Frame = Readonly<{ x: number; scale: number }>

const between = (a: number, b: number, share: number) => a + (b - a) * share

/** As close as it can be with everyone who fights in the picture, and the player. */
const framing = ({ player, enemies }: State): Frame => {
  const standing = enemies.filter(({ health }) => health > 0)
  const places = [player, ...standing].map(({ x }) => x)
  const [left, right] = [Math.min(...places), Math.max(...places)]
  const fitting = FIELD.width / (right - left + AROUND)
  const scale = Math.max(NEAR, Math.min(NEARER, fitting))
  // It looks a little farther than anybody can go, but no farther.
  const aside = FIELD.width / 2 - EDGE - FIELD.width / 2 / scale
  const middle = FIELD.width / 2
  const x = (left + right) / 2
  return { x: Math.max(middle - aside, Math.min(middle + aside, x)), scale }
}

/** Shakes, jumps closer as something lands, and rushes into the next battle. */
export const createCamera = (
  world: Container,
  shade: Graphics,
  /** Where the middle of the floor is in the field. */
  floor: Vector,
) => {
  let shake = 0
  let offset: Vector = { x: 0, y: 0 }
  let closer = 0
  let wasCloser = 0
  let focus: Vector = { x: floor.x, y: -90 }
  let since = 0
  const wide: Frame = { x: floor.x, scale: NEAR }
  let frame = { before: wide, now: wide }

  return {
    /** Jolts the given way: 1 is for a heavy blow. */
    jolt(strength: number, way: number) {
      shake = Math.max(shake, strength)
      offset = { x: way * strength * 14, y: strength * 5 }
    },
    /** Jumps closer to a place, and back. */
    closeUp(amount: number, x: number, y: number) {
      closer = Math.max(closer, amount)
      focus = { x, y }
    },
    step(state: State, isNew: boolean) {
      const { stop } = state
      since = isNew ? 0 : since + 1
      const was = isNew ? wide : frame.now
      const goal = framing(state)
      const now = {
        x: was.x + (goal.x - was.x) * 0.045,
        scale: was.scale + (goal.scale - was.scale) * 0.045,
      }
      frame = { before: was, now: stop > 0 ? was : now }
      shake *= 0.86
      wasCloser = closer
      if (stop < 5) closer *= 0.9
      const size = shake * 13
      offset = {
        x: offset.x * 0.5 + (Math.random() - 0.5) * size,
        y: offset.y * 0.5 + (Math.random() - 0.5) * size,
      }
    },
    draw({ decided, fight, player }: State, alpha: number) {
      const isMore = player.health > 0 && fight < LAST_FIGHT
      const into = isMore
        ? Math.max(0, (decided + alpha - AFTERWARDS + INTO) / INTO)
        : 0
      const rush = into * into * into
      const opened = Math.min(1, (since + alpha) / OPENING)
      const settle = (1 - opened) * (1 - opened)
      // In the end, it goes to whoever is left, low enough for the words above.
      const last = isMore ? 0 : Math.min(1, Math.max(0, decided - 30) / 90)
      const ending = last * last * (3 - 2 * last)
      const close = between(wasCloser, closer, alpha)
      const framed = between(
        between(frame.before.scale, frame.now.scale, alpha),
        NEAR,
        ending,
      )
      const scale =
        framed * (1 + close + rush * 2.4 + settle * 0.7 + ending * 0.08)
      const pull = Math.min(1, close * 1.6 + rush + ending * 0.8)
      const isOnPlayer = rush > 0 || ending > 0
      const aim = ending > 0 ? -188 : rush > 0 ? -70 : focus.y
      const center = between(frame.before.x, frame.now.x, alpha)
      // The floor stays where it is as the camera comes closer.
      const rest = -ABOVE / framed
      const middle = {
        x: center + ((isOnPlayer ? player.x : focus.x) - center) * pull,
        y: rest + (aim - rest) * pull,
      }
      const low = { x: FIELD.width / 2, y: floor.y - ABOVE }
      world.pivot.set(middle.x, middle.y)
      world.position.set(low.x + offset.x, low.y + offset.y)
      world.scale.set(scale)
      world.rotation = rush * 0.5

      shade.clear()
      // Two soft flashes, as a battle begins from nowhere
      const wink = into > 0 && into < 0.62 ? Math.sin(into * 20) : 0
      const white = wink * 0.55
      if (white > 0.02) {
        shade
          .rect(0, 0, FIELD.width, FIELD.height)
          .fill({ color: "#fff3d6", alpha: Math.min(0.85, white) })
      }
      const shut = into > 0.55 ? (into - 0.55) / 0.45 : 1 - opened
      if (shut <= 0) return
      const high = FIELD.height / BANDS
      // Slashes from both sides, each a little later than the one before
      for (let i = 0; i < BANDS; i += 1) {
        const share = Math.max(0, Math.min(1, shut * 1.7 - (i / BANDS) * 0.7))
        if (share === 0) continue
        const way = i % 2 === 0 ? 1 : -1
        const edge = way > 0 ? 0 : FIELD.width
        const far = edge + way * share * (FIELD.width + SLANT)
        const top = i * high - 1
        const low = top + high + 2
        const slash = (tip: number, color: string) =>
          shade
            .poly([edge, top, tip, top, tip - way * SLANT, low, edge, low])
            .fill(color)
        slash(far + way * 26, i % 3 === 0 ? "#ff4f5e" : "#ff7a3d")
        slash(far, "#0b0b10")
      }
    },
  }
}

export type Camera = ReturnType<typeof createCamera>
