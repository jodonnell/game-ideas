import { Container, FillGradient, Graphics } from "pixi.js"
import { RUNNER_SIZE, RUNNER_X } from "./place"
import { mix, pulse } from "./shapes"

const radial = (
  stops: readonly Readonly<{ offset: number; color: string }>[],
) =>
  new FillGradient({
    type: "radial",
    center: { x: 0.5, y: 0.5 },
    innerRadius: 0,
    outerCenter: { x: 0.5, y: 0.5 },
    outerRadius: 0.5,
    colorStops: [...stops],
  })

/**
 * As long as nothing plays, the only light is what the spoon gives. It lies behind all
 * that comes, so that it never hides anything.
 */
export const createDarkness = () => {
  const container = new Container()
  const night = new Graphics().circle(0, 0, 1500).fill(
    radial([
      { offset: 0.1, color: "rgba(3,6,12,0)" },
      { offset: 0.36, color: "rgba(3,6,12,0.4)" },
      { offset: 0.7, color: "rgba(3,6,12,0.92)" },
      { offset: 1, color: "rgba(3,6,12,0.95)" },
    ]),
  )
  const shine = new Graphics().circle(0, 0, 330).fill(
    radial([
      { offset: 0, color: "rgba(255,205,90,0.5)" },
      { offset: 0.4, color: "rgba(255,190,80,0.17)" },
      { offset: 1, color: "rgba(255,180,70,0)" },
    ]),
  )
  shine.blendMode = "add"
  container.addChild(night, shine)
  return {
    container,
    /** `feet` is where on the screen the runner's feet are. */
    draw(feet: number, fullness: number, beat: number) {
      const y = feet - 75 * RUNNER_SIZE
      night.position.set(RUNNER_X + 60, y)
      night.alpha = 0.34 * (1 - fullness) ** 1.3
      night.visible = night.alpha > 0.01
      shine.position.set(RUNNER_X - 30, y)
      shine.alpha = mix(0.75, 0.25, fullness)
      shine.scale.set(1 + 0.05 * pulse(beat / 2, 2))
    },
  }
}
