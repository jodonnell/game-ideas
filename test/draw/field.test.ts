import { describe, expect, it } from "vitest"
import { fitField } from "@/src/draw/field"
import { FIELD } from "@/src/sim/field"

describe("the field in the window", () => {
  it("fills a window of its own shape", () => {
    const fit = fitField(FIELD.width / 2, FIELD.height / 2)
    expect(fit).toEqual({ scale: 0.5, x: 0, y: 0 })
  })

  it("is in the middle of a wider or higher one, and all of it is seen", () => {
    expect(fitField(FIELD.width + 200, FIELD.height)).toEqual({
      scale: 1,
      x: 100,
      y: 0,
    })
    expect(fitField(FIELD.width, FIELD.height + 200)).toEqual({
      scale: 1,
      x: 0,
      y: 100,
    })
  })
})
