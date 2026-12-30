import type { Graphics } from "pixi.js"

type Bit = {
  kind: "spark" | "puff" | "ring" | "star" | "swoosh" | "streak" | "shield"
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  age: number
  life: number
  /** For a swoosh, from where to where it turns. */
  from: number
  to: number
}

/** Drawn behind the fighters, so that they are never hidden by a blow. */
const BEHIND: ReadonlySet<Bit["kind"]> = new Set([
  "star",
  "ring",
  "swoosh",
  "puff",
])

/** What flies about for a moment after a blow. Here y grows downwards. */
export const createEffects = () => {
  let bits: Bit[] = []
  const add = (bit: Partial<Bit> & Pick<Bit, "kind" | "x" | "y">) =>
    void bits.push({
      vx: 0,
      vy: 0,
      size: 10,
      color: "#ffffff",
      age: 0,
      life: 16,
      from: 0,
      to: 0,
      ...bit,
    })
  // Only looks, so any chance will do.
  const spread = (by: number) => (Math.random() - 0.5) * 2 * by

  return {
    /** Sparks that fly on the way the blow went. */
    sparks(x: number, y: number, way: number, count: number, color: string) {
      for (let i = 0; i < count; i += 1) {
        const speed = 5 + Math.random() * 11
        const angle = spread(1.1)
        add({
          kind: "spark",
          x,
          y,
          vx: Math.cos(angle) * speed * way,
          vy: Math.sin(angle) * speed - 2,
          size: 3 + Math.random() * 3,
          color: i % 3 === 0 ? "#ffffff" : color,
          life: 9 + Math.random() * 9,
        })
      }
    },
    star(x: number, y: number, size: number, color: string) {
      add({ kind: "star", x, y, size, color, life: 9, from: spread(1) })
    },
    ring(x: number, y: number, size: number, color: string) {
      add({ kind: "ring", x, y, size, color, life: 15 })
    },
    dust(x: number, count: number) {
      for (let i = 0; i < count; i += 1) {
        add({
          kind: "puff",
          x: x + spread(16),
          y: -Math.random() * 6,
          vx: spread(3.4),
          vy: -Math.random() * 1.6,
          size: 6 + Math.random() * 9,
          color: "#8d80ac",
          life: 18 + Math.random() * 14,
        })
      }
    },
    swoosh(
      x: number,
      y: number,
      way: number,
      size: number,
      from: number,
      to: number,
      color: string,
    ) {
      const turn = (angle: number) => (way > 0 ? -angle : Math.PI + angle)
      add({
        kind: "swoosh",
        x,
        y,
        size,
        color,
        from: turn(from),
        to: turn(to),
        life: 10,
      })
    },
    /** A line that stays behind whoever flies. */
    streak(x: number, y: number, vx: number, vy: number, color: string) {
      add({ kind: "streak", x, y, from: vx, to: vy, size: 12, color, life: 12 })
    },
    /** A knight's shield, knocked out of his hands */
    shield(x: number, y: number, way: number) {
      add({ kind: "shield", x, y, vx: way * 6, vy: -13, size: 1, life: 70 })
    },
    step() {
      for (const bit of bits) {
        bit.age += 1
        bit.x += bit.vx
        bit.y += bit.vy
        if (bit.kind === "spark") {
          bit.vy += 0.5
          bit.vx *= 0.94
        } else if (bit.kind === "shield") {
          bit.vy += 0.8
          bit.from += bit.vx * 0.05
          if (bit.y > -12 && bit.vy > 0) {
            bit.vy *= -0.45
            bit.vx *= 0.6
          }
        } else bit.vx *= 0.9
      }
      bits = bits.filter(({ age, life }) => age < life)
    },
    draw(behind: Graphics, front: Graphics, alpha: number) {
      for (const bit of bits) {
        const { kind, size, color } = bit
        const g = BEHIND.has(kind) ? behind : front
        const gone = Math.min(1, (bit.age + alpha) / bit.life)
        const left = 1 - gone
        const x = bit.x + bit.vx * alpha
        const y = bit.y + bit.vy * alpha
        if (kind === "spark") {
          g.moveTo(x, y)
            .lineTo(x - bit.vx * 1.6 * left, y - bit.vy * 1.6 * left)
            .stroke({ width: size * left + 2, color, cap: "round" })
        } else if (kind === "puff") {
          g.circle(x, y, size * (0.6 + gone)).fill({ color, alpha: left * 0.6 })
        } else if (kind === "ring") {
          g.circle(x, y, size * (0.25 + 0.75 * Math.sqrt(gone))).stroke({
            width: 12 * left + 1,
            color,
            alpha: left,
          })
        } else if (kind === "star") {
          const outer = size * (0.7 + 0.5 * gone)
          g.star(x, y, 7, outer, outer * 0.42 * left, bit.from).fill({
            color,
            alpha: gone < 0.6 ? 1 : left * 2,
          })
        } else if (kind === "streak") {
          g.moveTo(x, y)
            .lineTo(x - bit.from, y - bit.to)
            .stroke({ width: size * left, color, cap: "round" })
        } else if (kind === "shield") {
          drawLooseShield(g, bit, Math.min(1, left * 4))
        } else {
          drawSwoosh(g, bit, gone)
        }
      }
    },
  }
}

const SHIELD = [-17, -30, 0, -38, 17, -30, 17, 6, 0, 40, -17, 6]

const drawLooseShield = (g: Graphics, bit: Bit, alpha: number) => {
  const { x, y, from: angle } = bit
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const points = SHIELD.map((_, i) => {
    const [across, down] = [SHIELD[i - (i % 2)], SHIELD[i - (i % 2) + 1]]
    return i % 2 === 0
      ? x + across * cos - down * sin
      : y + across * sin + down * cos
  })
  g.poly(points).stroke({ width: 10, color: "#15121f", alpha, join: "round" })
  g.poly(points).fill({ color: "#e0a83a", alpha })
  // The same cross as on his arm
  for (const [across, down] of [
    [0, 26],
    [11, 0],
  ]) {
    const [dx, dy] = [across * cos - down * sin, across * sin + down * cos]
    g.moveTo(x - dx, y - dy)
      .lineTo(x + dx, y + dy)
      .stroke({ width: 5, color: "#fff0c2", alpha, cap: "round" })
  }
}

const TURNS = 12

/** A sickle that runs along the way of a fist or a sword, and fades. */
const drawSwoosh = (g: Graphics, bit: Bit, gone: number) => {
  const { x, y, size, from, to, color } = bit
  const tail = from + (to - from) * gone * 0.8
  const points: number[] = []
  for (let i = 0; i <= TURNS; i += 1) {
    const angle = tail + ((to - tail) * i) / TURNS
    points.push(x + Math.cos(angle) * size, y + Math.sin(angle) * size)
  }
  for (let i = TURNS; i >= 0; i -= 1) {
    const angle = tail + ((to - tail) * i) / TURNS
    const inner = size * (1 - (0.42 * i) / TURNS)
    points.push(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner)
  }
  g.poly(points).fill({ color, alpha: 0.85 * (1 - gone) })
}

export type Effects = ReturnType<typeof createEffects>
