import type { Container } from "pixi.js"
import { NO_INPUT, type GameInput } from "@/src/sim/input"

/** Shows a game. It decides nothing. */
export type View<State> = Readonly<{
  /** Called every frame, with how far it is between the last two steps, 0 to 1. */
  draw: (before: State, now: State, alpha: number) => void
  /** Called once for each step: for sounds, sparks and shaking. */
  onStep?: (before: State, now: State) => void
}>

type Game<State> = Readonly<{
  title: string
  /** What it is, in a sentence. */
  pitch: string
  /** What the player does with their hands, in a line. */
  controls: string
  begin: (seed: number) => State
  /** The state after one more step. It never changes the one before. */
  step: (state: State, input: GameInput) => State
  /** What to say once the game is over, or null until then. */
  outcome: (state: State) => string | null
  /** Whether it gets the player's input once it is over, too, to play about. */
  staysOpen?: boolean
  /** Adds what it draws to `field`, which is cleared away for it afterwards. */
  createView: (field: Container) => View<State>
}>

/** One go at a game, from its beginning. */
type Run = Readonly<{
  step: (input: GameInput) => void
  draw: (alpha: number) => void
  outcome: () => string | null
}>

/** A game for the menu, which doesn't know what is in its state. */
export type PlayableGame = Readonly<{
  title: string
  pitch: string
  controls: string
  start: (field: Container, seed: number) => Run
}>

export const defineGame = <State>(game: Game<State>): PlayableGame => ({
  title: game.title,
  pitch: game.pitch,
  controls: game.controls,
  start(field, seed) {
    const view = game.createView(field)
    let now = game.begin(seed)
    let before = now
    let outcome: string | null = null
    return {
      step(input) {
        before = now
        // It goes on once it is over, so that what flies still lands.
        const isOpen = outcome === null || game.staysOpen
        now = game.step(now, isOpen ? input : NO_INPUT)
        outcome ??= game.outcome(now)
        view.onStep?.(before, now)
      },
      draw: (alpha) => view.draw(before, now, alpha),
      outcome: () => outcome,
    }
  },
})
