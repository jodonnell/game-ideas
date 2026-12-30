import { FIELD } from "@/src/sim/field"

/** How the whole field fits in the middle of a window. */
export const fitField = (width: number, height: number) => {
  const scale = Math.min(width / FIELD.width, height / FIELD.height)
  return {
    scale,
    x: (width - FIELD.width * scale) / 2,
    y: (height - FIELD.height * scale) / 2,
  }
}
