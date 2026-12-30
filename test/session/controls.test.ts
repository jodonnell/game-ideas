// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createControls, type Controls, type Pad } from "@/src/session/controls"
import { NO_INPUT } from "@/src/sim/input"

let pads: (Pad | null)[] = []
let hasFocus = true
let controls: Controls
const onCommand = vi.fn()

const key = (type: "keydown" | "keyup", code: string, more = {}) =>
  window.dispatchEvent(new KeyboardEvent(type, { code, ...more }))
const mouse = (type: string, init: MouseEventInit) =>
  window.dispatchEvent(new MouseEvent(type, init))
const pad = (down: number[] = [], axes = [0, 0, 0, 0]): Pad => ({
  axes,
  buttons: Array.from({ length: 16 }, (_, i) => ({
    pressed: down.includes(i),
  })),
})
const usePad = (next: Pad) => {
  pads = [null, next]
  controls.update()
}
const start = () =>
  createControls({
    toField: ({ x, y }) => ({ x: x * 2, y: y * 2 }),
    onCommand,
    gamepads: () => pads,
    hasFocus: () => hasFocus,
  })

beforeEach(() => {
  pads = []
  hasFocus = true
  onCommand.mockClear()
  controls = start()
})
afterEach(() => controls.dispose())

describe("controls", () => {
  it("give nothing while nothing is touched", () => {
    expect(controls.takeInput()).toEqual(NO_INPUT)
  })

  it("walk by WASD and by the arrows, and not faster diagonally", () => {
    key("keydown", "KeyD")
    expect(controls.takeInput().move).toEqual({ x: 1, y: 0 })
    key("keydown", "ArrowUp")
    const { move } = controls.takeInput()
    expect(Math.hypot(move.x, move.y)).toBeCloseTo(1)
    expect(move.x).toBeCloseTo(-move.y)
  })

  it("tell of a press and of letting go once each", () => {
    key("keydown", "Space")
    const down = { isDown: true, isPressed: true, isReleased: false }
    expect(controls.takeInput().primary).toEqual(down)
    key("keydown", "Space", { repeat: true })
    expect(controls.takeInput().primary).toEqual({ ...down, isPressed: false })
    key("keyup", "Space")
    expect(controls.takeInput().primary.isReleased).toBe(true)
    expect(controls.takeInput().primary).toEqual(NO_INPUT.primary)
  })

  it("don't miss a tap that is over before the next step", () => {
    key("keydown", "KeyE")
    key("keyup", "KeyE")
    expect(controls.takeInput().use).toEqual({
      isDown: false,
      isPressed: true,
      isReleased: true,
    })
  })

  it("don't miss a tap on a way either", () => {
    key("keydown", "ArrowUp")
    key("keyup", "ArrowUp")
    expect(controls.takeInput().move).toEqual({ x: 0, y: -1 })
    expect(controls.takeInput().move).toEqual({ x: 0, y: 0 })
  })

  it("go the way that was pressed last while its opposite is still held", () => {
    key("keydown", "ArrowDown")
    controls.takeInput()
    key("keydown", "ArrowUp")
    expect(controls.takeInput().move).toEqual({ x: 0, y: -1 })
    key("keyup", "ArrowUp")
    expect(controls.takeInput().move).toEqual({ x: 0, y: 1 })
  })

  it("hold a button until the last key for it is let go", () => {
    key("keydown", "Space")
    mouse("mousedown", { button: 0 })
    controls.takeInput()
    key("keyup", "Space")
    expect(controls.takeInput().primary).toEqual({
      isDown: true,
      isPressed: false,
      isReleased: false,
    })
  })

  it("give the mouse as a point in the field", () => {
    mouse("mousemove", { clientX: 10, clientY: 20 })
    mouse("mousedown", { button: 2, clientX: 10, clientY: 20 })
    const input = controls.takeInput()
    expect(input.pointer).toEqual({ x: 20, y: 40 })
    expect(input.secondary.isPressed).toBe(true)
  })

  it("let go of everything as the window loses focus", () => {
    key("keydown", "KeyD")
    key("keydown", "Space")
    controls.takeInput()
    window.dispatchEvent(new Event("blur"))
    const input = controls.takeInput()
    expect(input.move).toEqual({ x: 0, y: 0 })
    expect(input.primary.isReleased).toBe(true)
  })

  it("let go as Cmd is, as a Mac hides what was let go under it", () => {
    key("keydown", "KeyD")
    key("keyup", "MetaLeft", { key: "Meta" })
    expect(controls.takeInput().move).toEqual({ x: 0, y: 0 })
  })

  it("leave shortcuts to the browser", () => {
    key("keydown", "KeyR", { metaKey: true })
    key("keydown", "KeyD", { ctrlKey: true })
    expect(onCommand).not.toHaveBeenCalled()
    expect(controls.takeInput()).toEqual(NO_INPUT)
  })

  it("start again and open the menu", () => {
    key("keydown", "KeyR")
    key("keydown", "Escape")
    expect(onCommand.mock.calls).toEqual([["restart"], ["menu"]])
  })

  it("stop listening once they are disposed of", () => {
    controls.dispose()
    key("keydown", "KeyR")
    key("keydown", "KeyD")
    expect(onCommand).not.toHaveBeenCalled()
    expect(controls.takeInput()).toEqual(NO_INPUT)
  })
})

describe("a gamepad", () => {
  it("walks, aims and presses", () => {
    usePad(pad([7], [0, 1, -1, 0]))
    const input = controls.takeInput()
    expect(input.move).toEqual({ x: 0, y: 1 })
    expect(input.stick).toEqual({ x: -1, y: 0 })
    expect(input.primary.isPressed).toBe(true)
  })

  it("lets a stick rest a little off its middle", () => {
    usePad(pad([], [0.1, 0.1, -0.1, 0]))
    expect(controls.takeInput()).toEqual(NO_INPUT)
  })

  it("takes over from the mouse until that is moved again", () => {
    mouse("mousemove", { clientX: 10, clientY: 20 })
    usePad(pad([], [1, 0, 0, 0]))
    expect(controls.takeInput().pointer).toBeNull()
    usePad(pad())
    expect(controls.takeInput().pointer).toBeNull()
    mouse("mousemove", { clientX: 1, clientY: 2 })
    expect(controls.takeInput().pointer).toEqual({ x: 2, y: 4 })
  })

  it("starts again with Y and opens the menu with Start, once a press", () => {
    usePad(pad([3]))
    usePad(pad([3]))
    usePad(pad([9]))
    expect(onCommand.mock.calls).toEqual([["restart"], ["menu"]])
  })

  it("doesn't press what was already down as the game began", () => {
    pads = [pad([0])]
    controls.dispose()
    controls = start()
    controls.update()
    expect(controls.takeInput().primary.isDown).toBe(false)
    usePad(pad())
    usePad(pad([0]))
    expect(controls.takeInput().primary.isPressed).toBe(true)
  })

  it("does nothing in a window without focus", () => {
    hasFocus = false
    usePad(pad([0], [1, 0, 0, 0]))
    expect(controls.takeInput()).toEqual(NO_INPUT)
  })
})
