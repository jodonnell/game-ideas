import type { PlayableGame } from "@/src/session/game"

type MenuEntry = Readonly<{ id: string; game: PlayableGame }>

/** The list of games. Each is a link, so that a game has an address too. */
export const createMenu = (entries: readonly MenuEntry[]): HTMLElement => {
  const menu = document.createElement("nav")
  menu.className = "menu"
  const heading = document.createElement("h1")
  heading.textContent = "Game ideas"
  menu.append(
    heading,
    ...entries.map(({ id, game }) => {
      const link = document.createElement("a")
      link.href = `#${id}`
      const title = document.createElement("strong")
      title.textContent = game.title
      const pitch = document.createElement("span")
      pitch.textContent = game.pitch
      link.append(title, pitch)
      return link
    }),
  )
  return menu
}
