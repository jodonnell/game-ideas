import { Container, Graphics } from "pixi.js"
import type { Colour } from "../sim/colour"
import { blobLook } from "./belts"
import { markOf } from "./marks"
import { paintOf } from "./paint"

/** A blob of a paint, with the mark of that. */
export const createMarked = () => {
  const look = new Container()
  const blob = new Graphics(blobLook)
  const mark = new Graphics()
  look.addChild(blob, mark)
  return {
    look,
    show(colour: Colour) {
      blob.tint = paintOf(colour)
      mark.context = markOf(colour)
    },
  }
}
