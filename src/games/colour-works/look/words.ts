import { Container, Graphics, Text } from "pixi.js"

/** Words in the page's own font. `onReady` is called once that has come. */
export const createWords = (
  words: string,
  fontSize: number,
  onReady?: () => void,
) => {
  const text = new Text({
    text: words,
    style: { fontFamily: "Open Sans, sans-serif", fontSize, fill: "white" },
    anchor: 0.5,
    resolution: 2,
  })
  void document.fonts.load(`${fontSize}px "Open Sans"`).then(() => {
    if (text.destroyed) return
    // Only a change makes it draw itself again.
    text.style.fontSize = fontSize + 0.01
    onReady?.()
  })
  return text
}

/** Words on a dark label. */
export const createLabel = (fontSize: number) => {
  const label = new Container()
  const back = new Graphics()
  const text = createWords("", fontSize, () => write(text.text))
  label.addChild(back, text)
  const write = (words: string) => {
    text.text = words
    const [width, height] = [text.width + 32, text.height + 14]
    back
      .clear()
      .roundRect(-width / 2, -height / 2, width, height, height / 2)
      .fill({ color: 0x2a2a30, alpha: 0.92 })
  }
  return { label, write }
}
