import { GraphicsContext } from "pixi.js"

/** An empty drop: paint is missing here. */
export const emptyDrop = new GraphicsContext()
  .circle(0, 0, 11)
  .fill(0xffffff)
  .moveTo(0, -7.5)
  .quadraticCurveTo(6, -0.5, 5, 2.5)
  .arc(0, 2, 5, 0.1, Math.PI - 0.1)
  .quadraticCurveTo(-6, -0.5, 0, -7.5)
  .stroke({ width: 2.4, color: 0x33343a, join: "round" })
  .moveTo(-7.5, 7.5)
  .lineTo(7.5, -7.5)
  .stroke({ width: 2.4, color: 0xd8323c, cap: "round" })

/** How big it is as it calls for the player. */
export const callSize = (time: number) => 1.05 + Math.sin(time / 7) * 0.2
