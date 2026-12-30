import type { Container } from "pixi.js"

/** As many of one thing as each frame needs, used over and over. */
export const createPool = <Item extends Container>(
  layer: Container,
  make: () => Item,
) => {
  const items: Item[] = []
  let used = 0
  return {
    next(): Item {
      const item = items[used] ?? make()
      if (used === items.length) {
        items.push(item)
        layer.addChild(item)
      }
      used += 1
      item.visible = true
      return item
    },
    /** Hides those that this frame didn't need. */
    finish() {
      for (const item of items.slice(used)) item.visible = false
      used = 0
    },
  }
}
