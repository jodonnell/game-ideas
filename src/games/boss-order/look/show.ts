import type { Container } from "pixi.js"

/** What can't be seen isn't drawn at all: large things cost much to draw. */
export const show = (thing: Container, alpha: number) => {
  thing.alpha = alpha
  thing.visible = alpha > 0.01
}
