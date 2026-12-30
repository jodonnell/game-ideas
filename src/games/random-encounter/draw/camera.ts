import type { Container, Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"
import { AFTERWARDS, type State } from "../sim/rules"
import { LAST_FIGHT } from "../sim/fights"

/** The fighters are shown this much larger than the rules count. */
const NEAR = 1.5
/** How long the way into the next battle takes. */
export const INTO = 36
const BANDS = 6
/** How far a slash leans */
const SLANT = 110
const OPENING = 22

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
  let focus: Vector = { x: floor.x, y: -90 }
  let since = 0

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
    step({ stop }: State, isNew: boolean) {
      since = isNew ? 0 : since + 1
      shake *= 0.86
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
      // In the end, it goes slowly up to whoever is left.
      const last = isMore ? 0 : Math.min(1, Math.max(0, decided - 30) / 90)
      const ending = last * last * (3 - 2 * last)
      const scale =
        NEAR * (1 + closer + rush * 2.4 + settle * 0.7 + ending * 0.22)
      const pull = Math.min(1, closer * 1.6 + rush + ending * 0.8)
      const isOnPlayer = rush > 0 || ending > 0
      const middle = {
        x: FIELD.width / 2 + ((isOnPlayer ? player.x : focus.x) - 640) * pull,
        y: -160 + ((isOnPlayer ? -70 : focus.y) + 160) * pull,
      }
      const low = { x: FIELD.width / 2, y: floor.y - 160 * NEAR }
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
