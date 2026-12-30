import type { Graphics } from "pixi.js"
import type { Fighter } from "../sim/fighter"
import { LAST_FIGHT } from "../sim/fights"
import { STARTLED } from "./saying"

const INK = "#15121f"
/** First the winner's fist goes up. */
const FOUND = 16

const drawSandwich = (g: Graphics, x: number, y: number) => {
  const layer = (up: number, high: number, half: number, color: string) =>
    g.roundRect(x - half, y - up, half * 2, high, 4).fill(color)
  g.roundRect(x - 27, y - 23, 54, 42, 10).fill(INK)
  layer(18, 15, 21, "#e8b465")
  layer(5, 6, 23, "#7bdc4a")
  layer(0, 5, 21, "#ff6b5c")
  layer(-4, 10, 21, "#e8b465")
  g.circle(x - 8, y - 13, 2)
    .circle(x + 6, y - 11, 2)
    .fill("#fff0c2")
}

const drawLunch = (g: Graphics, x: number, y: number) => {
  g.moveTo(x - 6, y + 6)
    .lineTo(x - 20, y + 20)
    .stroke({ width: 17, color: INK, cap: "round" })
    .ellipse(x + 5, y - 4, 23, 20)
    .fill(INK)
    .moveTo(x - 6, y + 6)
    .lineTo(x - 20, y + 20)
    .stroke({ width: 7, color: "#fff3d6", cap: "round" })
    .ellipse(x + 5, y - 4, 18, 15)
    .fill("#c9713a")
    .ellipse(x + 10, y - 9, 7, 5)
    .fill("#eba262")
}

const drawGold = (g: Graphics, x: number, y: number, clock: number) => {
  for (let i = -1; i <= 1; i += 1) {
    // They turn in the air.
    const wide = 11 * Math.abs(Math.cos(clock * 0.07 + i)) + 2
    const up = y - (i === 0 ? 12 : 0)
    g.ellipse(x + i * 26, up, wide + 4, 16)
      .fill(INK)
      .ellipse(x + i * 26, up, wide, 12)
      .fill("#ffcf5c")
      .ellipse(x + i * 26, up, wide * 0.5, 7)
      .fill("#fff0a8")
  }
}

const DRAWN = [drawSandwich, drawLunch, drawGold]

/** What was found, held up like the greatest treasure there is. */
export const drawSpoils = (
  g: Graphics,
  hero: Fighter,
  fight: number,
  decided: number,
  clock: number,
) => {
  if (hero.health === 0 || hero.act !== "free" || decided < FOUND) return
  const pump = Math.abs(Math.sin(clock * 0.13))
  // It is dropped as the next battle breaks in.
  const fall = fight < LAST_FIGHT ? Math.max(0, decided - STARTLED) : 0
  const x = hero.x + hero.facing * (36 + pump * 8 + fall * 3)
  const y = -hero.height - 138 - pump * 24 - fall * 5 + fall * fall * 0.55
  if (y > -14) return
  if (fall === 0) {
    for (let i = 0; i < 8; i += 1) {
      const angle = clock * 0.02 + (i * Math.PI) / 4
      const at = (far: number, turn: number) => [
        x + Math.cos(angle + turn) * far,
        y + Math.sin(angle + turn) * far,
      ]
      g.poly([...at(30, 0), ...at(66, -0.13), ...at(66, 0.13)]).fill({
        color: "#fff0a8",
        alpha: 0.75,
      })
    }
  }
  DRAWN[fight](g, x, y, clock)
}
