import type { Screen } from "@/src/draw/screen"
import { createControls } from "@/src/session/controls"
import type { PlayableGame } from "@/src/session/game"
import { createLoop } from "@/src/session/loop"
import { createCaption } from "@/src/ui/caption"

type PlayOptions = Readonly<{
  screen: Screen
  game: PlayableGame
  newSeed: () => number
  onMenu: () => void
}>

/** Plays a game, over and over. `draw` is to be called before each drawing. */
export const play = ({ screen, game, newSeed, onMenu }: PlayOptions) => {
  const caption = createCaption(game.controls)
  document.body.append(caption.element)

  let run = game.start(screen.newField(), newSeed())
  const controls = createControls({
    toField: screen.toField,
    onCommand(command) {
      if (command === "menu") onMenu()
      else run = game.start(screen.newField(), newSeed())
    },
  })
  const loop = createLoop({
    onFrame: controls.update,
    step: () => run.step(controls.takeInput()),
  })
  loop.start()

  return {
    draw() {
      loop.advance()
      run.draw(loop.alpha())
      caption.show(run.outcome())
    },
    stop() {
      loop.stop()
      controls.dispose()
      caption.element.remove()
      screen.newField()
    },
  }
}
