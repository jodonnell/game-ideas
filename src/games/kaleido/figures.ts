import { Container, Graphics, GraphicsContext } from "pixi.js"

/** The strokes of each digit, cut from straight edges like glass: 10 by 16. */
const STROKES: Readonly<Record<string, readonly (readonly number[])[]>> = {
  0: [[3, 0, 10, 0, 10, 13, 7, 16, 0, 16, 0, 3, 3, 0]],
  1: [
    [1, 3, 5, 0, 5, 16],
    [1, 16, 9, 16],
  ],
  2: [[0, 0, 7, 0, 10, 3, 10, 7, 0, 13, 0, 16, 10, 16]],
  3: [
    [0, 0, 10, 0, 10, 13, 7, 16, 0, 16],
    [3, 8, 10, 8],
  ],
  4: [[7, 16, 7, 0, 0, 10, 0, 11, 10, 11]],
  5: [[10, 0, 0, 0, 0, 7, 7, 7, 10, 10, 10, 13, 7, 16, 0, 16]],
  6: [[9, 0, 3, 0, 0, 3, 0, 16, 7, 16, 10, 13, 10, 7, 0, 7]],
  7: [[0, 0, 10, 0, 10, 3, 4, 16]],
  8: [
    // With a waist, or it is too much like a 0
    [2, 0, 8, 0, 8, 5, 2, 8, 0, 10, 0, 16, 10, 16, 10, 10, 8, 8, 2, 5, 2, 0],
  ],
  9: [[1, 16, 7, 16, 10, 13, 10, 0, 3, 0, 0, 3, 0, 9, 10, 9]],
  // It takes no room of its own
  ".": [[13.5, 15, 13.5, 15.6]],
}
/** Only the letters that are needed. */
const LETTERS: Readonly<Record<string, readonly (readonly number[])[]>> = {
  a: [
    [0, 16, 0, 3, 3, 0, 10, 0, 10, 16],
    [0, 9, 10, 9],
  ],
  c: [[10, 0, 3, 0, 0, 3, 0, 16, 10, 16]],
  n: [[0, 16, 0, 0, 7, 0, 10, 3, 10, 16]],
  p: [[0, 16, 0, 0, 10, 0, 10, 6, 7, 9, 0, 9]],
  w: [
    [0, 0, 0, 16, 7, 16, 10, 13, 10, 0],
    [5, 6, 5, 16],
  ],
  b: [
    [0, 0, 7, 0, 10, 3, 10, 13, 7, 16, 0, 16, 0, 0],
    [0, 8, 10, 8],
  ],
  e: [
    [10, 0, 0, 0, 0, 16, 10, 16],
    [0, 8, 7, 8],
  ],
  s: STROKES[5],
  t: [
    [0, 0, 10, 0],
    [5, 0, 5, 16],
  ],
}
const HEIGHT = 16
const ADVANCE = 15

const contexts = new Map<string, GraphicsContext>()
const contextOf = (sign: string) => {
  const known = contexts.get(sign)
  if (known) return known
  const made = new GraphicsContext()
  for (const { width, color } of [
    { width: 6, color: "#07060c" },
    { width: 2.4, color: "#ffffff" },
  ]) {
    for (const [x, y, ...rest] of STROKES[sign] ?? LETTERS[sign]) {
      made.moveTo(x, y)
      for (let i = 0; i < rest.length; i += 2) made.lineTo(rest[i], rest[i + 1])
      made.stroke({ width, color, cap: "square", join: "miter" })
    }
  }
  contexts.set(sign, made)
  return made
}

/** Seconds, with a point and a smaller tenth. `align` is 0 for left and 0.5 for middle. */
export const createFigures = (height: number, align: 0 | 0.5) => {
  const element = new Container()
  const scale = height / HEIGHT
  const point = element.addChild(new Graphics(contextOf(".")))
  point.scale.set(scale)
  const digits: Graphics[] = []
  let shown = ""
  return {
    element,
    show(steps: number, stepsPerSecond: number) {
      const tenths = Math.floor((steps * 10) / stepsPerSecond)
      const text = String(tenths).padStart(2, "0")
      if (text === shown) return
      shown = text
      while (digits.length < text.length) {
        const digit = new Graphics()
        digits.push(digit)
        element.addChild(digit)
      }
      const width = (text.length - 1) * ADVANCE + 12
      point.x = ((text.length - 2) * ADVANCE - width * align) * scale
      digits.forEach((digit, i) => {
        digit.visible = i < text.length
        if (!digit.visible) return
        const isTenth = i === text.length - 1
        digit.context = contextOf(text[i])
        digit.scale.set(scale * (isTenth ? 0.6 : 1))
        digit.position.set(
          (i * ADVANCE + (isTenth ? 4 : 0) - width * align) * scale,
          (isTenth ? HEIGHT * 0.4 : 0) * scale,
        )
      })
    },
  }
}

/** Words in the same hand, around their middle or from their left. */
export const createWords = (words: string, height: number, align: 0 | 0.5) => {
  const element = new Container({ scale: height / HEIGHT })
  element.pivot.x = (words.length * ADVANCE - 5) * align
  for (const [i, letter] of [...words].entries()) {
    if (letter === " ") continue
    const sign = new Graphics(contextOf(letter))
    sign.x = i * ADVANCE
    element.addChild(sign)
  }
  return element
}
