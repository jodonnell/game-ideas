import type { Graphics } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import type { Vector } from "@/src/sim/input"

const RAYS = 22
/** Farther than any corner of the picture */
const FAR = 1500

type Burst = Readonly<{ at: Vector; color: string; ray: string; steps: number }>

/**
 * For the heaviest moments, the room is gone, and there is only the blow. It is
 * behind the fighters, so that they stand out against it.
 */
export const createBackdrop = () => {
  let burst: Burst | null = null
  let left = 0

  return {
    show(next: Burst) {
      burst = next
      left = next.steps
    },
    step() {
      left = Math.max(0, left - 1)
    },
    draw(g: Graphics) {
      if (!burst || left === 0) return
      const { at, color, ray, steps } = burst
      const alpha = Math.min(1, left / 6)
      g.rect(FIELD.width / 2 - FAR, -FAR, FAR * 2, FAR * 2).fill({
        color,
        alpha,
      })
      for (let i = 0; i < RAYS; i += 1) {
        // They creep outwards while everybody stands still.
        const angle = (i / RAYS) * Math.PI * 2 + (i % 3) * 0.07
        const near = 90 + ((i * 37) % 60) + (steps - left) * 5
        const width = 0.035 + ((i * 13) % 5) * 0.012
        g.poly([
          at.x + Math.cos(angle) * near,
          at.y + Math.sin(angle) * near,
          at.x + Math.cos(angle - width) * FAR,
          at.y + Math.sin(angle - width) * FAR,
          at.x + Math.cos(angle + width) * FAR,
          at.y + Math.sin(angle + width) * FAR,
        ]).fill({ color: ray, alpha })
      }
    },
    /** While it is at its brightest, fighters are only dark shapes. */
    isBright: () => left > 6,
  }
}

export type Backdrop = ReturnType<typeof createBackdrop>
