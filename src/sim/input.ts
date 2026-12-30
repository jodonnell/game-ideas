/** A place in the field, or a way to go. Y grows downwards, as on the screen. */
export type Vector = Readonly<{ x: number; y: number }>

/** A tap may be shorter than a step: it is pressed and released, but not down. */
export type Button = Readonly<{
  isDown: boolean
  /** It went down since the last step. */
  isPressed: boolean
  /** It was let go since the last step. */
  isReleased: boolean
}>

/** What the player does in one step. */
export type GameInput = Readonly<{
  /** The way they walk, at most 1 long: WASD, the arrows or the left stick. */
  move: Vector
  /** The right stick, at most 1 long. */
  stick: Vector
  /** Where the mouse is in the field, or null while a gamepad is used. */
  pointer: Vector | null
  /** Space, the left mouse button, or a gamepad's A or right trigger. */
  primary: Button
  /** Shift, the right mouse button, or a gamepad's B or left trigger. */
  secondary: Button
  /** E, or a gamepad's X. */
  use: Button
}>

const NO_VECTOR: Vector = { x: 0, y: 0 }
const NO_BUTTON: Button = {
  isDown: false,
  isPressed: false,
  isReleased: false,
}

export const NO_INPUT: GameInput = {
  move: NO_VECTOR,
  stick: NO_VECTOR,
  pointer: null,
  primary: NO_BUTTON,
  secondary: NO_BUTTON,
  use: NO_BUTTON,
}

/**
 * The way the player aims from where they are, 1 long. It is null if they don't:
 * keep the last one then.
 */
export const aimFrom = (
  { stick, pointer }: GameInput,
  from: Vector,
): Vector | null => {
  const isPushed = stick.x !== 0 || stick.y !== 0
  const x = isPushed ? stick.x : (pointer?.x ?? from.x) - from.x
  const y = isPushed ? stick.y : (pointer?.y ?? from.y) - from.y
  const length = Math.hypot(x, y)
  return length === 0 ? null : { x: x / length, y: y / length }
}
