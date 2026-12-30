/** The words over a game: how it is played, and how it ended. */
export const createCaption = (controls: string) => {
  const element = document.createElement("div")
  element.className = "caption"
  const outcome = document.createElement("p")
  outcome.className = "outcome"
  const help = document.createElement("p")
  help.textContent = `${controls} · R: again · Esc: menu`
  element.append(outcome, help)
  return {
    element,
    show(text: string | null) {
      const words = text ?? ""
      if (outcome.textContent !== words) outcome.textContent = words
    },
  }
}
