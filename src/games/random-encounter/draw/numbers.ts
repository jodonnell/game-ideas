import { Text, type Container } from "pixi.js"

const MOST = 8
const LIFE = 44
/** Blows that follow within this time are added up. */
const ROW = 40

type Note = {
  text: Text
  /** Whom it is about */
  who: number
  sum: number
  age: number
  x: number
  y: number
  size: number
}

/** How much was taken from somebody, over their head. A row of blows adds up. */
export const createNumbers = (parent: Container) => {
  const notes: Note[] = Array.from({ length: MOST }, () => {
    const text = new Text({
      text: "",
      style: {
        fontFamily: "Open Sans",
        fontSize: 34,
        fontWeight: "bold",
        fill: "#ffffff",
        stroke: { color: "#15121f", width: 7, join: "round" },
      },
    })
    text.anchor.set(0.5)
    text.visible = false
    parent.addChild(text)
    return { text, who: -1, sum: 0, age: LIFE, x: 0, y: 0, size: 1 }
  })
  let next = 0

  const show = (
    note: Note,
    words: string,
    color: string,
    change: Partial<Note>,
  ) => {
    note.text.text = words
    note.text.tint = color
    Object.assign(note, { age: 0, ...change })
  }
  const newest = (): Note => {
    next = (next + 1) % MOST
    return notes[next]
  }

  return {
    lost(who: number, amount: number, x: number, y: number, color: string) {
      const known = notes.find((each) => each.who === who && each.age < ROW)
      const sum = (known?.sum ?? 0) + amount
      const size = Math.min(1.5, 0.6 + sum / 40)
      show(known ?? newest(), String(sum), color, { who, sum, x, y, size })
    },
    say(words: string, x: number, y: number, color: string, size = 0.8) {
      show(newest(), words, color, { who: -1, sum: 0, x, y, size })
    },
    step() {
      for (const note of notes) note.age = Math.min(LIFE, note.age + 1)
    },
    draw() {
      for (const { text, age, x, y, size } of notes) {
        text.visible = age < LIFE
        const up = Math.min(1, age / 12)
        const pop = 1 + Math.max(0, 1 - age / 7) * 0.6
        text.position.set(x, y - Math.sin((up * Math.PI) / 2) * 34)
        text.scale.set(size * pop)
        text.alpha = Math.min(1, (LIFE - age) / 10)
      }
    },
  }
}

export type Numbers = ReturnType<typeof createNumbers>
