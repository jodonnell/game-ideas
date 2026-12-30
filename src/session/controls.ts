import type { Button, GameInput, Vector } from "@/src/sim/input"

type ButtonName = "primary" | "secondary" | "use"
type Command = "restart" | "menu"

/** The parts of a browser's `Gamepad` that are read. */
export type Pad = Readonly<{
  axes: readonly number[]
  buttons: readonly Readonly<{ pressed: boolean }>[]
}>

/** By where a key is, not what it types, so WASD keeps its shape on any layout. */
const WAYS: ReadonlyMap<string, Vector> = new Map([
  ["KeyW", { x: 0, y: -1 }],
  ["ArrowUp", { x: 0, y: -1 }],
  ["KeyS", { x: 0, y: 1 }],
  ["ArrowDown", { x: 0, y: 1 }],
  ["KeyA", { x: -1, y: 0 }],
  ["ArrowLeft", { x: -1, y: 0 }],
  ["KeyD", { x: 1, y: 0 }],
  ["ArrowRight", { x: 1, y: 0 }],
  ["pad12", { x: 0, y: -1 }],
  ["pad13", { x: 0, y: 1 }],
  ["pad14", { x: -1, y: 0 }],
  ["pad15", { x: 1, y: 0 }],
])
const BUTTONS: ReadonlyMap<string, ButtonName> = new Map([
  ["Space", "primary"],
  ["mouse0", "primary"],
  ["pad0", "primary"],
  ["pad7", "primary"],
  ["ShiftLeft", "secondary"],
  ["ShiftRight", "secondary"],
  ["mouse2", "secondary"],
  ["pad1", "secondary"],
  ["pad6", "secondary"],
  ["KeyE", "use"],
  ["pad2", "use"],
])
const COMMANDS: ReadonlyMap<string, Command> = new Map([
  ["KeyR", "restart"],
  ["Escape", "menu"],
  ["pad3", "restart"],
  ["pad9", "menu"],
])
/** A stick that is let go seldom rests right in its middle. */
const DEAD_ZONE = 0.2

type ControlsOptions = Readonly<{
  /** Where in the field a point of the window is. */
  toField: (inWindow: Vector) => Vector
  onCommand: (command: Command) => void
  gamepads?: () => readonly (Pad | null)[]
  hasFocus?: () => boolean
}>

/** Keyboard, mouse and every gamepad, as the hands of one player. */
export type Controls = Readonly<{
  /** Looks at the gamepads, which don't tell of changes. Call it every frame. */
  update: () => void
  /** What the player does in the next step. Each press is given only once. */
  takeInput: () => GameInput
  /** Stops listening. */
  dispose: () => void
}>

const atMostOne = ({ x, y }: Vector): Vector => {
  const length = Math.hypot(x, y)
  return length > 1 ? { x: x / length, y: y / length } : { x, y }
}

/** Of two opposite ways the later one counts, as fast fingers overlap. */
const lastOf = (ways: readonly Vector[]): Vector => ({
  x: ways.findLast(({ x }) => x !== 0)?.x ?? 0,
  y: ways.findLast(({ y }) => y !== 0)?.y ?? 0,
})

const stickAt = (x = 0, y = 0): Vector =>
  Math.hypot(x, y) < DEAD_ZONE ? { x: 0, y: 0 } : atMostOne({ x, y })

const sum = (vectors: readonly Vector[]): Vector =>
  vectors.reduce((a, b) => ({ x: a.x + b.x, y: a.y + b.y }), { x: 0, y: 0 })

const isPushed = ({ x, y }: Vector) => x !== 0 || y !== 0

export const createControls = ({
  toField,
  onCommand,
  gamepads = () => navigator.getGamepads?.() ?? [],
  hasFocus = () => document.hasFocus(),
}: ControlsOptions): Controls => {
  /** Every key and button that is down. */
  const down = new Set<string>()
  /** What went down since the last step, even if it is up again. */
  const tapped = new Set<string>()
  const pressed = new Set<ButtonName>()
  const released = new Set<ButtonName>()
  /** Where the mouse is in the window, unless a gamepad was used since. */
  let mouse: Vector | null = null
  let sticks: Readonly<{ move: Vector; aim: Vector }> = {
    move: { x: 0, y: 0 },
    aim: { x: 0, y: 0 },
  }

  const isDown = (name: ButtonName) =>
    [...down].some((each) => BUTTONS.get(each) === name)

  const press = (source: string) => {
    if (down.has(source)) return
    const name = BUTTONS.get(source)
    if (name && !isDown(name)) pressed.add(name)
    down.add(source)
    tapped.add(source)
    const command = COMMANDS.get(source)
    if (command) onCommand(command)
  }
  const letGo = (source: string) => {
    if (!down.delete(source)) return
    const name = BUTTONS.get(source)
    if (name && !isDown(name)) released.add(name)
  }
  const letGoOfAll = () => {
    ;[...down].forEach(letGo)
    tapped.clear()
  }

  const readPads = () => {
    const seen = hasFocus() ? gamepads().filter((pad) => pad !== null) : []
    const buttons = seen.flatMap((pad) =>
      pad.buttons.flatMap((button, i) => (button.pressed ? [`pad${i}`] : [])),
    )
    return {
      buttons: new Set(buttons),
      move: atMostOne(sum(seen.map(({ axes }) => stickAt(axes[0], axes[1])))),
      aim: atMostOne(sum(seen.map(({ axes }) => stickAt(axes[2], axes[3])))),
    }
  }
  /** Down since before the game began, such as the A that picked it. */
  let ignored: ReadonlySet<string> = readPads().buttons

  const update = () => {
    const { buttons, move, aim } = readPads()
    ignored = ignored.intersection(buttons)
    for (const source of down) {
      if (source.startsWith("pad") && !buttons.has(source)) letGo(source)
    }
    const fresh = buttons.difference(ignored)
    fresh.forEach(press)
    sticks = { move, aim }
    if (fresh.size > 0 || isPushed(move) || isPushed(aim)) mouse = null
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const { code, repeat } = event
    // Shortcuts like Cmd+R are the browser's.
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (!WAYS.has(code) && !BUTTONS.has(code) && !COMMANDS.has(code)) return
    event.preventDefault()
    if (!repeat) press(code)
  }
  const onKeyUp = ({ code, key }: KeyboardEvent) => {
    // While Cmd is down, a Mac doesn't tell of other keys being let go.
    if (key === "Meta") letGoOfAll()
    else letGo(code)
  }
  const onMouseMove = ({ clientX, clientY }: MouseEvent) => {
    mouse = { x: clientX, y: clientY }
  }
  const onMouseDown = (event: MouseEvent) => {
    onMouseMove(event)
    press(`mouse${event.button}`)
  }
  const onMouseUp = ({ button }: MouseEvent) => letGo(`mouse${button}`)
  const onContextMenu = (event: Event) => event.preventDefault()

  const listening = new AbortController()
  const { signal } = listening
  window.addEventListener("keydown", onKeyDown, { signal })
  window.addEventListener("keyup", onKeyUp, { signal })
  window.addEventListener("mousemove", onMouseMove, { signal })
  window.addEventListener("mousedown", onMouseDown, { signal })
  window.addEventListener("mouseup", onMouseUp, { signal })
  window.addEventListener("contextmenu", onContextMenu, { signal })
  window.addEventListener("blur", letGoOfAll, { signal })

  const buttonOf = (name: ButtonName): Button => ({
    isDown: isDown(name),
    isPressed: pressed.has(name),
    isReleased: released.has(name),
  })

  return {
    update,
    takeInput() {
      const ways = [...down.union(tapped)].flatMap(
        (each) => WAYS.get(each) ?? [],
      )
      const input: GameInput = {
        move: atMostOne(sum([lastOf(ways), sticks.move])),
        stick: sticks.aim,
        pointer: mouse && toField(mouse),
        primary: buttonOf("primary"),
        secondary: buttonOf("secondary"),
        use: buttonOf("use"),
      }
      tapped.clear()
      pressed.clear()
      released.clear()
      return input
    },
    dispose: () => listening.abort(),
  }
}
