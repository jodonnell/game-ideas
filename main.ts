import "./style.css"
import { createScreen } from "./src/draw/screen"
import { play } from "./src/play"
import type { PlayableGame } from "./src/session/game"
import { openSound } from "./src/session/sound"
import { createMenu } from "./src/ui/menu"

// Every folder in src/games is a game, so none has to be listed anywhere.
const files = import.meta.glob<PlayableGame>("./src/games/*/game.ts", {
  eager: true,
  import: "default",
})
const games = new Map(
  Object.entries(files).map(([path, game]) => [path.split("/")[3], game]),
)

/** `?seed=7` gives the same game each time, to try something again. */
const askedSeed = new URLSearchParams(location.search).get("seed")
const newSeed = () =>
  askedSeed === null ? Math.floor(Math.random() * 2 ** 32) : Number(askedSeed)

const screen = await createScreen()
openSound()
const menu = createMenu([...games].map(([id, game]) => ({ id, game })))
let playing: ReturnType<typeof play> | null = null

/** The address says which game is played: `#example`, or none for the menu. */
const goToAddress = () => {
  playing?.stop()
  playing = null
  menu.remove()
  const game = games.get(location.hash.slice(1))
  document.title = game?.title ?? "Game ideas"
  if (game) {
    const onMenu = () => {
      location.hash = ""
    }
    playing = play({ screen, game, newSeed, onMenu })
  } else {
    document.body.append(menu)
    menu.querySelector("a")?.focus()
  }
}

window.addEventListener("hashchange", goToAddress)
screen.onDraw(() => playing?.draw())
goToAddress()
document.documentElement.dataset.started = "true"
