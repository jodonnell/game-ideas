import type { Graphics } from "pixi.js"
import {
  DEEP,
  paintGlow,
  paintHills,
  paintSky,
  WIDE,
  type Place,
} from "./place"

const CLOUDS = [
  { x: -420, y: -345, size: 1 },
  { x: 60, y: -300, size: 0.7 },
  { x: 430, y: -365, size: 1.2 },
]
const FLOWERS = ["#fff6e0", "#ffd45c", "#ff9db0"]

const paintTree = (g: Graphics, x: number, y: number, size: number) => {
  g.rect(x - 5 * size, y - 34 * size, 10 * size, 36 * size).fill("#8f8f86")
  for (const [across, up, radius] of [
    [-20, 48, 24],
    [18, 50, 26],
    [0, 74, 28],
  ]) {
    g.circle(x + across * size, y - up * size, radius * size).fill("#8fc3ab")
  }
  g.circle(x - 8 * size, y - 82 * size, 14 * size).fill("#a5d3b8")
}

/** A way across the fields in the morning. It is pale, so that a slime isn't. */
export const meadow: Place = {
  paint(g) {
    paintSky(g, [
      "#6fbbe8",
      "#6fbbe8",
      "#7cc3ea",
      "#8bcbec",
      "#9ad3ec",
      "#acdbec",
      "#c0e4ea",
      "#d5ebe4",
      "#e8f0dc",
    ])
    paintGlow(g, 250, -320, 260, "#fff3c0", 0.05)
    g.circle(250, -320, 40).fill("#fff8dc")
    paintHills(g, 170, 130, 1.3, "#b3cfe0")
    paintHills(g, 118, 190, 4, "#b5dccb")
    // Far away, the castle where all this leads
    g.rect(-262, -226, 84, 130)
      .fill("#93afc9")
      .rect(-274, -254, 22, 158)
      .fill("#93afc9")
      .rect(-188, -270, 22, 174)
      .fill("#93afc9")
      .poly([-280, -254, -263, -284, -246, -254])
      .fill("#7f9bbb")
      .poly([-194, -270, -177, -304, -160, -270])
      .fill("#7f9bbb")
    paintHills(g, 132, 150, 2.2, "#b5dccb")
    for (const [x, size] of [
      [-470, 1],
      [-330, 0.8],
      [150, 0.75],
      [345, 1.1],
      [520, 0.9],
    ]) {
      paintTree(g, x, -66, size)
    }
    paintHills(g, 52, 230, 0.4, "#cfe6bb")
    for (let x = -WIDE / 2; x < WIDE / 2; x += 74) {
      g.roundRect(x, -46, 9, 46, 3).fill("#e9dfc4")
    }
    g.rect(-WIDE / 2, -38, WIDE, 6)
      .fill("#e9dfc4")
      .rect(-WIDE / 2, -20, WIDE, 6)
      .fill("#dccfae")
    // The way that they stand on, and the grass before it
    g.rect(-WIDE / 2, 0, WIDE, DEEP)
      .fill("#d9b277")
      .rect(-WIDE / 2, 0, WIDE, 6)
      .fill("#f0d39c")
    for (let i = 0; i < 60; i += 1) {
      const x = ((i * 263) % WIDE) - WIDE / 2
      g.ellipse(x, 16 + ((i * 17) % 24), 7 + (i % 4) * 2, 3).fill("#c49a61")
    }
    g.rect(-WIDE / 2, 52, WIDE, DEEP - 52).fill("#3f8a55")
    for (let x = -WIDE / 2; x < WIDE / 2; x += 13) {
      const high = 10 + ((x * x) % 11)
      g.poly([x - 7, 54, x + ((x * 7) % 5), 54 - high, x + 7, 54]).fill(
        "#3f8a55",
      )
    }
    for (let i = 0; i < 46; i += 1) {
      const x = ((i * 377) % WIDE) - WIDE / 2
      const y = 56 + ((i * 29) % 26)
      g.circle(x, y, 5)
        .fill(FLOWERS[i % 3])
        .circle(x, y, 2)
        .fill("#d98a3a")
    }
  },
  stir(g, clock) {
    for (const { x, y, size } of CLOUDS) {
      const at = ((x + clock * 0.12 * size + WIDE * 1.5) % WIDE) - WIDE / 2
      for (const [across, up, radius] of [
        [-42, 0, 22],
        [-12, 12, 32],
        [26, 6, 27],
        [54, -2, 17],
      ]) {
        g.circle(at + across * size, y - up * size, radius * size)
      }
      g.fill("#f7fbf4")
    }
    // Two butterflies that don't mind
    for (const [i, color] of ["#fff6e0", "#ffd45c"].entries()) {
      const x = Math.sin(clock * 0.011 + i * 2) * 260 + i * 90 - 60
      const y = -120 - i * 40 + Math.sin(clock * 0.05 + i) * 18
      const open = 2 + Math.abs(Math.sin(clock * 0.3 + i)) * 6
      g.ellipse(x - open, y, open, 6)
        .ellipse(x + open, y, open, 6)
        .fill(color)
    }
  },
}
