import { Container, Text } from "pixi.js"

const FONT = "Open Sans"

/** Words with a dark line around them, to be read over anything. */
export const createText = (size: number, color: string): Text => {
  const text = new Text({
    text: "",
    style: {
      fontFamily: FONT,
      fontSize: size,
      fontWeight: "bold",
      fill: color,
      stroke: { color: "#15121f", width: 6, join: "round" },
    },
  })
  text.anchor.set(0.5)
  return text
}

/** A place for words, unseen until their font is there: they would keep another. */
export const createWords = (parent: Container): Container => {
  const words = new Container()
  words.visible = false
  parent.addChild(words)
  void document.fonts.load(`bold 20px "${FONT}"`).then(() => {
    if (!words.destroyed) words.visible = true
  })
  return words
}
