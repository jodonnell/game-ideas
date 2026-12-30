import type { Container, Text } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { EDGE } from "./camera"
import { createText, createWords } from "./words"

const MOST = 8
const LIFE = 44
/** Blows that follow within this time are added up. */
const ROW = 40

/** Not so far out that a large number would be cut off */
const inPicture = (x: number, size: number): number => {
  const edge = EDGE + 12 + size * 44
  return Math.max(edge, Math.min(FIELD.width - edge, x))
}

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
  const words = createWords(parent)
  const notes: Note[] = Array.from({ length: MOST }, () => {
    const text = createText(34, "#ffffff")
    text.visible = false
    words.addChild(text)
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
    // One over the other, so that both can be read
    for (const each of notes) {
      if (each === note || each.age >= LIFE) continue
      const isOver = Math.abs(each.x - note.x) < 60
      if (isOver && Math.abs(each.y - note.y) < 36) note.y = each.y - 36
    }
  }
  const newest = (): Note => {
    next = (next + 1) % MOST
    return notes[next]
  }

  return {
    lost(who: number, amount: number, x: number, y: number, color: string) {
      const known = notes.find((each) => each.who === who && each.age < ROW)
      const sum = (known?.sum ?? 0) + amount
      const size = Math.min(1.15, 0.65 + sum / 60)
      const place = { who, sum, x: inPicture(x, size), y, size }
      show(known ?? newest(), String(sum), color, place)
    },
    say(words: string, x: number, y: number, color: string, size: number) {
      show(newest(), words, color, {
        who: -1,
        sum: 0,
        x: inPicture(x, size),
        y,
        size,
      })
    },
    clear() {
      for (const note of notes) note.age = LIFE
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
