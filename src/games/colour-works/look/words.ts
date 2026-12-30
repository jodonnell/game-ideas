import { Text } from "pixi.js"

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
