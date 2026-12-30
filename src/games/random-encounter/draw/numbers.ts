import { Text, type Container } from "pixi.js"

const MOST = 8
const LIFE = 44

type Number = { text: Text; age: number; x: number; y: number; size: number }

/** How much a blow took, hopping off whoever it hit. */
export const createNumbers = (parent: Container) => {
  const pool: Number[] = Array.from({ length: MOST }, () => {
    const text = new Text({
      text: "",
      style: {
        fontFamily: "Open Sans, sans-serif",
        fontSize: 34,
        fontWeight: "bold",
        fill: "#ffffff",
        stroke: { color: "#15121f", width: 7, join: "round" },
      },
    })
    text.anchor.set(0.5)
    text.visible = false
    parent.addChild(text)
    return { text, age: LIFE, x: 0, y: 0, size: 1 }
  })
  let next = 0

  return {
    show(amount: number, x: number, y: number, color: string) {
      const number = pool[next]
      next = (next + 1) % MOST
      number.text.text = String(amount)
      number.text.tint = color
      Object.assign(number, { age: 0, x, y, size: 0.62 + amount / 44 })
    },
    step() {
      for (const number of pool) number.age = Math.min(LIFE, number.age + 1)
    },
    draw() {
      for (const { text, age, x, y, size } of pool) {
        text.visible = age < LIFE
        const up = Math.min(1, age / 12)
        const pop = 1 + Math.max(0, 1 - age / 7) * 0.8
        text.position.set(x, y - Math.sin((up * Math.PI) / 2) * 34)
        text.scale.set(size * pop)
        text.alpha = Math.min(1, (LIFE - age) / 10)
      }
    },
  }
}

export type Numbers = ReturnType<typeof createNumbers>
