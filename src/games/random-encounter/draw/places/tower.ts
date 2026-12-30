import type { Graphics } from "pixi.js"
import { DEEP, drawFlame, HIGH, paintGlow, WIDE, type Place } from "./place"

const CANDLES = [
  [-205, -118],
  [205, -118],
  [-236, -96],
  [236, -96],
]
const BOOKS = ["#3f7f86", "#a0604a", "#c9a35a", "#5a6f9a", "#7c4f5e"]
const MOON = { x: 0, y: -232, radius: 118 }

const paintShelf = (g: Graphics, x: number) => {
  g.rect(x - 96, -372, 192, 372).fill("#1f3a41")
  for (let row = 0; row < 5; row += 1) {
    const y = -300 + row * 72
    g.rect(x - 88, y - 60, 176, 60).fill("#132a31")
    let at = x - 84
    for (let i = 0; at < x + 66; i += 1) {
      const chance = Math.abs(Math.sin(row * 7.1 + i * 3.7 + x) * 91.7) % 1
      const wide = 10 + chance * 9
      const high = 34 + ((chance * 100) % 18)
      if (chance > 0.16) {
        const color = BOOKS[Math.floor(chance * 50) % BOOKS.length]
        g.rect(at, y - high, wide, high)
          .fill({ color, alpha: 0.55 })
          .rect(at + 2, y - high + 6, wide - 4, 3)
          .fill({ color: "#ffe9b0", alpha: 0.35 })
      }
      at += wide + 2
    }
    g.rect(x - 96, y, 192, 8).fill("#2d525a")
  }
}

/** High up at the mage's, by night. All is green and blue, but for him. */
export const tower: Place = {
  paint(g) {
    g.rect(-WIDE / 2, -HIGH, WIDE, HIGH).fill("#173039")
    for (let row = 0; row < 15; row += 1) {
      for (let i = -8; i <= 8; i += 1) {
        const chance = Math.abs(Math.sin(row * 5.3 + i * 41.9) * 311.7) % 1
        g.roundRect(i * 116 + (row % 2) * 58, -HIGH + 10 + row * 50, 112, 46, 5)
        g.fill(chance > 0.6 ? "#1d3a44" : "#1a353f")
      }
    }
    const { x, y, radius } = MOON
    paintGlow(g, x, y, 330, "#bfe9e4", 0.02)
    g.circle(x, y, radius + 16)
      .fill("#3b656c")
      .circle(x, y, radius)
      .fill("#0f2438")
      .circle(x + 34, y - 26, 48)
      .fill("#f4f2d4")
      .circle(x + 20, y - 38, 9)
      .fill("#dcdcb8")
      .circle(x + 50, y - 14, 12)
      .fill("#dcdcb8")
    paintShelf(g, -400)
    paintShelf(g, 400)
    paintShelf(g, 640)
    paintShelf(g, -640)
    for (const [at, up] of CANDLES) {
      paintGlow(g, at, up - 40, 120, "#ffd98a", 0.02)
      g.rect(at - 3, up, 6, -up)
        .fill("#0f2028")
        .rect(at - 14, up - 2, 28, 6)
        .fill("#0f2028")
        .roundRect(at - 7, up - 26, 14, 26, 3)
        .fill("#d8cfae")
    }
    g.rect(-WIDE / 2, 0, WIDE, DEEP)
      .fill("#2c4a4c")
      .rect(-WIDE / 2, 0, WIDE, 6)
      .fill("#5f8f8c")
    for (let i = -9; i <= 9; i += 1) {
      g.moveTo(i * 62, 6)
        .lineTo(i * 90, DEEP)
        .stroke({ width: 3, color: "#213a3d" })
    }
    for (const at of [28, 66]) g.rect(-WIDE / 2, at, WIDE, 3).fill("#213a3d")
  },
  stir(g, clock) {
    const { x, y, radius } = MOON
    for (let i = 0; i < 9; i += 1) {
      const angle = i * 2.4
      const far = radius * (0.35 + ((i * 37) % 55) / 100)
      const alpha = 0.55 + Math.sin(clock * 0.05 + i * 2) * 0.4
      g.circle(
        x - 30 + Math.cos(angle) * far * 0.7,
        y + Math.sin(angle) * far,
        2.5,
      )
      g.fill({ color: "#eafcff", alpha })
    }
    g.rect(x - 4, y - radius, 8, radius * 2)
      .rect(x - radius, y - 4, radius * 2, 8)
      .fill("#3b656c")
    for (const [at, up] of CANDLES) {
      drawFlame(g, at, up - 26, 0.55, clock, ["#ffb45c", "#fff0b8"])
    }
    // Two books that put themselves back
    for (const side of [-1, 1]) {
      const at = side * 292 + Math.sin(clock * 0.013 + side) * 26
      const high = -250 + Math.sin(clock * 0.03 + side * 2) * 16
      const open = 6 + Math.abs(Math.sin(clock * 0.12 + side)) * 9
      g.poly([
        at,
        high,
        at - 24,
        high - open,
        at - 24,
        high + 14,
        at,
        high + 20,
      ])
        .poly([
          at,
          high,
          at + 24,
          high - open,
          at + 24,
          high + 14,
          at,
          high + 20,
        ])
        .fill("#d8cfae")
        .rect(at - 1.5, high, 3, 20)
        .fill("#8a7f5e")
    }
  },
}
