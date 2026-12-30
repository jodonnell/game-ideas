import { Container, Graphics, Text } from "pixi.js"
import { FIELD } from "@/src/sim/field"
import { BOSS, peeksFor } from "../sim/boss"
import { PLAYER } from "../sim/player"
import { outcome, type State } from "../sim/rules"
import { COLORS } from "./colors"
import { smooth } from "./motion"
import { show } from "./show"

const BAR = {
  x: FIELD.width / 2 - 300,
  y: 664,
  width: 600,
  height: 13,
} as const

const NAME = { x: BAR.x + BAR.width + 20, y: BAR.y + BAR.height / 2 } as const

/** Who meets it for the first time sees its name in large letters. */
const CARD = { comes: 5, stays: 23, goes: 14, size: 5 } as const

const drawName = (size: number) =>
  new Text({
    text: "THE MILLSTONE",
    anchor: { x: 0, y: 0.5 },
    style: {
      fontFamily: "Open Sans",
      fontSize: 16 * size,
      letterSpacing: 6 * size,
      fill: COLORS.eye,
      stroke: { color: COLORS.outline, width: size > 1 ? 2 * size : 5 },
    },
  })

/** The health of both. */
export const createHud = () => {
  const view = new Container()
  const bars = new Graphics()
  const name = drawName(1)
  const card = drawName(CARD.size)
  // Neither is drawn before it is seen: the font may not be there yet.
  show(name, 0)
  show(card, 0)
  card.anchor.x = 0.5
  card.position.set(FIELD.width / 2, 366)
  const words = new Text({
    anchor: 0.5,
    style: {
      fontFamily: "Open Sans",
      fontSize: 32,
      fill: COLORS.white,
      stroke: { color: COLORS.outline, width: 8, join: "round" },
    },
  })
  show(words, 0)
  const status = new Container()
  status.addChild(bars, name)
  name.position.set(NAME.x, NAME.y)
  view.addChild(status, card, words)
  /** What was just lost is seen for a moment. */
  let lost: number = BOSS.health
  let shownHealth = 0
  let isNew = false
  /** For how many steps its name is to be seen. */
  let named = 0
  let healthBefore: number = BOSS.health
  /** Lights up as it loses much at once: from 1 down to 0. */
  let struck = 0

  return {
    view,
    onStep(state: State) {
      const { boss, stepsOver } = state
      isNew ||= peeksFor(boss) > 0
      const told = outcome(state)
      if (told !== null) {
        words.text = told
        // Once it is won, there is room where the bars were.
        words.position.set(FIELD.width / 2, boss.health === 0 ? 670 : 146)
        show(words, Math.min(1, words.alpha + 0.08))
      }
      if (boss.health === 0) show(status, Math.max(0, 1 - stepsOver / 60))
      struck = healthBefore - boss.health > 1 ? 1 : Math.max(0, struck - 0.05)
      healthBefore = boss.health
      lost = Math.max(boss.health, lost - 0.35)
      if (boss.act !== "enter" || boss.stepsLeft < 40) {
        shownHealth = Math.min(1, shownHealth + 0.03)
        named += 1
      }
    },
    draw({ player, boss }: State, time: number) {
      const large = isNew
        ? 1 - smooth((named - CARD.comes - CARD.stays) / CARD.goes)
        : 0
      const comes = Math.min(1, named / CARD.comes)
      show(name, shownHealth * (1 - large))
      show(card, comes * large)
      card.scale.set(1.3 - 0.3 * comes)
      const wide = (health: number) =>
        BAR.width * Math.min(health / BOSS.health, shownHealth)
      bars.clear()
      if (shownHealth > 0) {
        bars
          .roundRect(BAR.x - 4, BAR.y - 4, BAR.width + 8, BAR.height + 8, 6)
          .fill(COLORS.outline)
          .stroke({ color: COLORS.player, width: 5, alpha: struck })
          .rect(BAR.x, BAR.y, wide(lost), BAR.height)
          .fill(COLORS.white)
          .rect(BAR.x, BAR.y, wide(boss.health), BAR.height)
          .fill(COLORS.dangerLight)
          // Half its health, where it gets angry.
          .rect(FIELD.width / 2 - 2, BAR.y - 4, 4, BAR.height + 8)
          .fill(COLORS.outline)
      }
      for (let i = 0; i < PLAYER.health; i += 1) {
        const x = BAR.x - 178 + i * 34
        const y = BAR.y + BAR.height / 2
        const isLast = player.health === 1 && i === 0
        const beat = isLast ? Math.max(0, Math.sin(time * 0.18)) * 4 : 0
        bars
          .circle(x, y, 14 + beat)
          .fill(isLast ? COLORS.white : COLORS.outline)
        bars
          .circle(x, y, 10)
          .fill(i < player.health ? COLORS.player : COLORS.wallLight)
      }
    },
  }
}
