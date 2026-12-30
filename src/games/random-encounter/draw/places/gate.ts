import type { Graphics } from "pixi.js"
import { drawFlame, DEEP, paintGlow, paintSky, WIDE, type Place } from "./place"

const TOP = 285
const TORCHES = [-190, 190]
const BANNERS = [-330, 330]
const STONE = ["#5f4a63", "#67506a", "#58445d"]

const paintStones = (g: Graphics) => {
  g.rect(-WIDE / 2, -TOP, WIDE, TOP).fill("#473650")
  for (let row = 0; row < 6; row += 1) {
    for (let i = -10; i <= 10; i += 1) {
      const x = i * 92 + (row % 2) * 46
      // Each stone is a little different, and always the same.
      const chance = Math.abs(Math.sin(row * 12.9 + i * 78.2) * 437.5) % 1
      g.roundRect(x + 2, -TOP + row * 48 + 2, 88, 44, 5).fill(
        STONE[Math.floor(chance * 3)],
      )
    }
  }
  for (let x = -WIDE / 2; x < WIDE / 2; x += 88) {
    g.rect(x, -TOP - 38, 52, 40).fill("#58445d")
    g.rect(x, -TOP - 38, 52, 6).fill("#b5788a")
  }
  g.rect(-WIDE / 2, -TOP - 2, WIDE, 7).fill("#9a6a80")
}

const paintGate = (g: Graphics) => {
  const arch = (half: number, color: string) =>
    g
      .moveTo(-half, 0)
      .lineTo(-half, -150)
      .arc(0, -150, half, Math.PI, 0)
      .lineTo(half, 0)
      .fill(color)
  arch(122, "#8a6a80")
  arch(100, "#2b1f33")
  for (const x of [-75, -50, -25, 0, 25, 50, 75]) {
    const top = -150 - Math.sqrt(100 * 100 - x * x)
    g.rect(x - 4, top, 8, -top).fill("#46344f")
  }
  for (const y of [-50, -110, -170]) g.rect(-98, y, 196, 7).fill("#46344f")
}

/** Before the castle, as the sun goes down. Only the sky and the torches are warm. */
export const gate: Place = {
  paint(g) {
    paintSky(g, [
      "#5b3f77",
      "#5b3f77",
      "#7c4a7e",
      "#a35a7d",
      "#cc6e74",
      "#ec8b69",
      "#f9ad6a",
      "#ffc97d",
      "#ffc97d",
    ])
    paintStones(g)
    paintGate(g)
    for (const x of TORCHES) {
      paintGlow(g, x, -210, 230, "#ffa04c", 0.034)
      g.roundRect(x - 5, -196, 10, 44, 4)
        .fill("#241a2c")
        .rect(x - 13, -202, 26, 9)
        .fill("#241a2c")
    }
    g.rect(-WIDE / 2, 0, WIDE, DEEP)
      .fill("#5b4660")
      .rect(-WIDE / 2, 0, WIDE, 6)
      .fill("#a87c8e")
    // Cobbles, larger the nearer they are
    for (const [row, high] of [14, 19, 25].entries()) {
      const y = [10, 27, 49][row]
      const wide = 58 + row * 18
      for (let x = -WIDE / 2 + row * 23; x < WIDE / 2; x += wide) {
        g.roundRect(x + 2, y, wide - 5, high, 7).fill("#4c3a54")
      }
    }
    g.rect(-WIDE / 2, 78, WIDE, DEEP - 78).fill("#33263c")
  },
  stir(g, clock) {
    for (const x of TORCHES) {
      drawFlame(g, x, -202, 1, clock, ["#ff9a3c", "#ffe08a"])
    }
    for (const x of BANNERS) {
      const wave = (i: number) => Math.sin(clock * 0.04 + x + i) * 5
      g.poly([
        x - 30,
        -262,
        x + 30,
        -262,
        x + 30 + wave(0),
        -130,
        x + wave(1),
        -152,
        x - 30 + wave(0),
        -130,
      ])
        .fill("#c23b4a")
        .rect(x - 36, -268, 72, 8)
        .fill("#241a2c")
        .circle(x + wave(0) * 0.4, -212, 13)
        .fill("#ffcf7a")
    }
  },
}
