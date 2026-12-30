import { describe, expect, it } from "vitest"
import { aimFrom, NO_INPUT } from "@/src/sim/input"

const here = { x: 100, y: 100 }

describe("aiming", () => {
  it("goes from the player to the mouse, with a length of 1", () => {
    const input = { ...NO_INPUT, pointer: { x: 130, y: 140 } }
    expect(aimFrom(input, here)).toEqual({ x: 0.6, y: 0.8 })
  })

  it("goes by the right stick if that is pushed, however far", () => {
    const input = { ...NO_INPUT, pointer: here, stick: { x: 0, y: -0.5 } }
    expect(aimFrom(input, here)).toEqual({ x: 0, y: -1 })
  })

  it("is nowhere without either, so that a game can keep the last one", () => {
    expect(aimFrom(NO_INPUT, here)).toBeNull()
  })

  it("is nowhere with the mouse right on the player", () => {
    expect(aimFrom({ ...NO_INPUT, pointer: here }, here)).toBeNull()
  })
})
